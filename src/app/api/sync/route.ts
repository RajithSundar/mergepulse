import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import crypto from "node:crypto";
import { desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { getActiveGitHubToken } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { repoCandidates, repositories, syncRuns } from "@/db/schema";
import {
  ghArchiveHourUrl,
  parseGhArchiveGzipStream,
  finalizeTallies,
} from "@/lib/gharchive";
import { enrichRepoBatch } from "@/lib/github";

async function discoverViaGitHubSearch(
  token: string,
  limit: number,
  excludeIds: Set<string>
): Promise<Array<{ owner: string; name: string; fullName: string }>> {
  const since = new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10);
  const queries = [
    `topic:mergepulse is:public archived:false sort:updated-desc`,
    `stars:>2000 pushed:>${since} is:public archived:false sort:updated-desc`,
    `stars:400..2000 pushed:>${since} is:public archived:false sort:updated-desc`,
    `good-first-issues:>3 stars:>150 pushed:>${since} is:public archived:false sort:updated-desc`,
  ];

  const found: Array<{ owner: string; name: string; fullName: string }> = [];
  const seen = new Set<string>(excludeIds);

  for (const q of queries) {
    if (found.length >= limit) break;
    const query = `query {
      search(query: ${JSON.stringify(q)}, type: REPOSITORY, first: 50) {
        nodes {
          ... on Repository {
            nameWithOwner
            isFork
          }
        }
      }
    }`;

    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "MergePulse/0.1",
      },
      body: JSON.stringify({ query }),
    });

    if (!res.ok) continue;
    const json = (await res.json()) as {
      data?: {
        search?: {
          nodes?: Array<{ nameWithOwner?: string; isFork?: boolean }>;
        };
      };
    };

    for (const n of json.data?.search?.nodes ?? []) {
      if (!n.nameWithOwner || n.isFork) continue;
      const key = n.nameWithOwner.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const [owner, name] = n.nameWithOwner.split("/");
      if (owner && name) {
        found.push({ owner, name, fullName: n.nameWithOwner });
      }
      if (found.length >= limit) break;
    }
  }

  return found;
}

export async function POST(req: NextRequest) {
  const token = await getActiveGitHubToken();
  if (!token) {
    return NextResponse.json(
      { error: "Sign in with GitHub first to sync live repositories." },
      { status: 401 }
    );
  }

  let hours = 2;
  let limit = 80;
  try {
    const body = (await req.json()) as { hours?: number; limit?: number };
    if (body.hours && body.hours >= 1 && body.hours <= 6) hours = body.hours;
    if (body.limit && body.limit >= 10 && body.limit <= 150) limit = body.limit;
  } catch {
    // defaults are fine
  }

  await ensureSchema();
  const db = getDb();
  const runId = crypto.randomUUID();
  const startedAt = Date.now();
  const staleCutoff = startedAt - 24 * 3_600_000;

  await db.insert(syncRuns).values({
    id: runId,
    stage: "enrich",
    status: "running",
    itemsProcessed: 0,
    startedAt,
  });

  try {
    // First pull any unenriched or stale candidates already in repo_candidates
    let queued = await db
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

    let discoverySource: "gharchive-queue" | "gharchive-live" | "github-search" =
      "gharchive-queue";

    // If queue has fewer than `limit` repos, stream fresh GH Archive hours
    if (queued.length < limit) {
      discoverySource = "gharchive-live";
      const acc = new Map<
        string,
        { count: number; actors: Set<string>; lastSeenAt: number }
      >();

      const now = Date.now();
      for (let offset = 2; offset < 2 + hours; offset++) {
        const target = new Date(now - offset * 3_600_000);
        const url = ghArchiveHourUrl(target);
        try {
          const res = await fetch(url, {
            headers: { "User-Agent": "MergePulse/0.1" },
            signal: AbortSignal.timeout(20_000),
          });
          if (!res.ok || !res.body) continue;
          const nodeStream = Readable.fromWeb(
            res.body as unknown as import("node:stream/web").ReadableStream
          );
          await parseGhArchiveGzipStream(nodeStream, acc);
        } catch {
          // continue to next hour
        }
      }

      const tallies = finalizeTallies(acc, 1).slice(0, 600);
      for (const c of tallies) {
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

      queued = await db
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
    }

    let targets: Array<{ owner: string; name: string; fullName: string }> =
      queued
        .map((c) => {
          const [owner, name] = c.fullName.split("/");
          return owner && name ? { owner, name, fullName: c.fullName } : null;
        })
        .filter(
          (x): x is { owner: string; name: string; fullName: string } =>
            x !== null
        );

    if (targets.length < limit) {
      const existingRows = await db
        .select({ id: repositories.id })
        .from(repositories);
      const excludeIds = new Set<string>(existingRows.map((r) => r.id));
      for (const t of targets) excludeIds.add(t.fullName.toLowerCase());

      const extra = await discoverViaGitHubSearch(
        token,
        limit - targets.length,
        excludeIds
      );
      if (extra.length > 0) {
        discoverySource =
          targets.length > 0 ? "gharchive-live" : "github-search";
        targets = [...targets, ...extra];
      }
    }

    // Enrich in batches of 10 via GitHub GraphQL
    let enrichedCount = 0;
    let rateLimitRemaining: number | null = null;

    for (let i = 0; i < targets.length; i += 10) {
      const batch = targets.slice(i, i + 10);
      const { results, rateLimitRemaining: rem } = await enrichRepoBatch(
        batch.map(({ owner, name }) => ({ owner, name })),
        token
      );
      enrichedCount += results.length;
      rateLimitRemaining = rem;

      const now = Date.now();
      for (const item of batch) {
        await db
          .update(repoCandidates)
          .set({ lastEnrichedAt: now })
          .where(eq(repoCandidates.fullName, item.fullName));
      }

      if (rem !== null && rem < 100) break;
    }

    await db
      .update(syncRuns)
      .set({
        status: "success",
        itemsProcessed: enrichedCount,
        rateLimitRemaining,
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));

    return NextResponse.json({
      ok: true,
      source: discoverySource,
      enriched: enrichedCount,
      rateLimitRemaining,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Sync failed";
    await db
      .update(syncRuns)
      .set({
        status: "failed",
        errorMessage: msg.slice(0, 500),
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
