import "dotenv/config";
import { Readable } from "node:stream";
import crypto from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { getDb, ensureSchema } from "../src/db";
import { repoCandidates, syncRuns } from "../src/db/schema";
import {
  ghArchiveHourUrl,
  parseGhArchiveGzipStream,
  finalizeTallies,
} from "../src/lib/gharchive";

function getArg(name: string, fallback: number): number {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!found) return fallback;
  const parsed = Number(found.split("=")[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

async function main() {
  const hours = getArg("hours", 6);
  const minEvents = getArg("min-events", 2);

  await ensureSchema();
  const db = getDb();
  const runId = crypto.randomUUID();
  const startedAt = Date.now();

  await db.insert(syncRuns).values({
    id: runId,
    stage: "discover",
    status: "running",
    itemsProcessed: 0,
    startedAt,
  });

  const acc = new Map<
    string,
    { count: number; actors: Set<string>; lastSeenAt: number }
  >();

  try {
    // GH Archive lags ~1-2 hours behind wall clock
    const now = Date.now();
    for (let offset = 2; offset < 2 + hours; offset++) {
      const target = new Date(now - offset * 3_600_000);
      const url = ghArchiveHourUrl(target);
      console.log(`[discover] Fetching ${url}`);

      const res = await fetch(url, {
        headers: { "User-Agent": "MergePulse/0.1" },
      });
      if (!res.ok || !res.body) {
        console.warn(`[discover] Skipping ${url} (HTTP ${res.status})`);
        continue;
      }

      const nodeStream = Readable.fromWeb(
        res.body as unknown as import("node:stream/web").ReadableStream
      );
      await parseGhArchiveGzipStream(nodeStream, acc);
    }

    const candidates = finalizeTallies(acc, minEvents).slice(0, 1500);
    console.log(
      `[discover] Found ${candidates.length} active candidate repos (>= ${minEvents} human PR events)`
    );

    for (const c of candidates) {
      await db
        .insert(repoCandidates)
        .values({
          fullName: c.fullName,
          prEventCount: c.prEventCount,
          uniqueActors: c.uniqueActors,
          lastSeenAt: c.lastSeenAt,
        })
        .onConflictDoUpdate({
          target: repoCandidates.fullName,
          set: {
            prEventCount: sql`${repoCandidates.prEventCount} + ${c.prEventCount}`,
            uniqueActors: sql`max(${repoCandidates.uniqueActors}, ${c.uniqueActors})`,
            lastSeenAt: c.lastSeenAt,
          },
        });
    }

    await db
      .update(syncRuns)
      .set({
        status: "success",
        itemsProcessed: candidates.length,
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));

    console.log(`[discover] Done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db
      .update(syncRuns)
      .set({
        status: "failed",
        errorMessage: msg.slice(0, 500),
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));
    console.error("[discover] Failed:", msg);
    process.exit(1);
  }
}

main();
