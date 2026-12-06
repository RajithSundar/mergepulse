import "dotenv/config";
import crypto from "node:crypto";
import { desc, eq, isNull, lt, or } from "drizzle-orm";
import { getDb, ensureSchema } from "../src/db";
import { repoCandidates, syncRuns } from "../src/db/schema";
import { enrichRepoBatch } from "../src/lib/github";

function getArg(name: string, fallback: number): number {
  const found = process.argv.find((a) => a.startsWith(`--${name}=`));
  if (!found) return fallback;
  const parsed = Number(found.split("=")[1]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.error(
      "[enrich] GITHUB_TOKEN is not set. Add a GitHub PAT to .env.local or run `pnpm sync:seed` for local demo data."
    );
    process.exit(1);
  }

  const limit = getArg("limit", 150);
  const staleHours = getArg("stale-hours", 24);
  const batchSize = 10;

  await ensureSchema();
  const db = getDb();
  const runId = crypto.randomUUID();
  const startedAt = Date.now();
  const staleCutoff = startedAt - staleHours * 3_600_000;

  await db.insert(syncRuns).values({
    id: runId,
    stage: "enrich",
    status: "running",
    itemsProcessed: 0,
    startedAt,
  });

  try {
    const candidates = await db
      .select()
      .from(repoCandidates)
      .where(
        or(
          isNull(repoCandidates.lastEnrichedAt),
          lt(repoCandidates.lastEnrichedAt, staleCutoff)
        )
      )
      .orderBy(desc(repoCandidates.prEventCount))
      .limit(limit);

    console.log(`[enrich] Enriching ${candidates.length} candidate repositories`);

    let processed = 0;
    let lastRateLimit: number | null = null;

    for (let i = 0; i < candidates.length; i += batchSize) {
      const slice = candidates.slice(i, i + batchSize);
      const parsed = slice
        .map((c) => {
          const [owner, name] = c.fullName.split("/");
          return owner && name ? { owner, name, fullName: c.fullName } : null;
        })
        .filter((x): x is { owner: string; name: string; fullName: string } => x !== null);

      const { results, rateLimitRemaining } = await enrichRepoBatch(
        parsed.map(({ owner, name }) => ({ owner, name })),
        token
      );
      lastRateLimit = rateLimitRemaining;
      processed += results.length;

      const now = Date.now();
      for (const item of parsed) {
        await db
          .update(repoCandidates)
          .set({ lastEnrichedAt: now })
          .where(eq(repoCandidates.fullName, item.fullName));
      }

      console.log(
        `[enrich] Batch ${Math.floor(i / batchSize) + 1}: enriched ${results.length}/${parsed.length} (rate limit remaining: ${rateLimitRemaining ?? "?"})`
      );

      if (rateLimitRemaining !== null && rateLimitRemaining < 100) {
        console.warn("[enrich] Stopping early to preserve GitHub API rate limit.");
        break;
      }
    }

    await db
      .update(syncRuns)
      .set({
        status: "success",
        itemsProcessed: processed,
        rateLimitRemaining: lastRateLimit,
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));

    console.log(
      `[enrich] Completed ${processed} repos in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
    );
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
    console.error("[enrich] Failed:", msg);
    process.exit(1);
  }
}

main();
