import { NextRequest, NextResponse } from "next/server";
import { Readable } from "node:stream";
import crypto from "node:crypto";
import { desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  repoCandidates,
  repositories,
  repoSubmissions,
  repoUniversities,
  syncRuns,
} from "@/db/schema";
import {
  ghArchiveHourUrl,
  parseGhArchiveGzipStream,
  finalizeTallies,
} from "@/lib/gharchive";
import { enrichRepoBatch } from "@/lib/github";
import {
  extractUniversitySlugFromTopics,
  isTrustedCampusOrg,
} from "@/lib/university-matching";

/**
 * Single GraphQL query to discover all public repos tagged with `topic:mergepulse`.
 * Trusted campus orgs auto-approve into their university hub; individual student repos
 * enter the `repo_submissions` moderation queue (skipping already-reviewed repos).
 */
async function scanMergePulseTaggedRepos(token: string) {
  const query = `query {
    search(query: "topic:mergepulse is:public archived:false sort:updated-desc", type: REPOSITORY, first: 50) {
      nodes {
        ... on Repository {
          nameWithOwner
          isFork
          owner { login }
          repositoryTopics(first: 15) {
            nodes { topic { name } }
          }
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

  if (!res.ok) return { autoApproved: 0, queuedForModeration: 0 };
  const json = (await res.json()) as {
    data?: {
      search?: {
        nodes?: Array<{
          nameWithOwner?: string;
          isFork?: boolean;
          owner?: { login?: string };
          repositoryTopics?: { nodes?: Array<{ topic: { name: string } }> };
        }>;
      };
    };
  };

  const db = getDb();
  const existingSubs = await db
    .select({ fullName: repoSubmissions.fullName })
    .from(repoSubmissions);
  const seenSubs = new Set(existingSubs.map((s) => s.fullName.toLowerCase()));

  const trustedBatch: Array<{
    owner: string;
    name: string;
    universitySlug: string | null;
  }> = [];
  let queuedForModeration = 0;

  for (const node of json.data?.search?.nodes ?? []) {
    if (!node.nameWithOwner || node.isFork) continue;
    const topics = (node.repositoryTopics?.nodes ?? []).map((t) => t.topic.name);
    const uniSlug = extractUniversitySlugFromTopics(topics);
    const [owner, name] = node.nameWithOwner.split("/");
    if (!owner || !name) continue;

    if (isTrustedCampusOrg(owner, uniSlug)) {
      trustedBatch.push({ owner, name, universitySlug: uniSlug });
    } else if (!seenSubs.has(node.nameWithOwner.toLowerCase())) {
      seenSubs.add(node.nameWithOwner.toLowerCase());
      await db.insert(repoSubmissions).values({
        id: crypto.randomUUID(),
        fullName: node.nameWithOwner,
        universitySlug: uniSlug,
        note: uniSlug
          ? `Detected via GitHub topics: mergepulse + mergepulse-${uniSlug}`
          : "Detected via GitHub topic: mergepulse",
        submittedBy: owner,
        status: "pending",
        createdAt: Date.now(),
      });
      queuedForModeration += 1;
    }
  }

  let autoApproved = 0;
  for (let i = 0; i < trustedBatch.length; i += 10) {
    const slice = trustedBatch.slice(i, i + 10);
    const { results } = await enrichRepoBatch(
      slice.map(({ owner, name }) => ({ owner, name })),
      token
    );
    for (const r of results) {
      const match = slice.find(
        (s) => `${s.owner}/${s.name}`.toLowerCase() === r.fullName.toLowerCase()
      );
      if (match?.universitySlug) {
        await db
          .insert(repoUniversities)
          .values({
            repoId: r.fullName.toLowerCase(),
            universitySlug: match.universitySlug,
            submittedBy: "trusted-topic",
            createdAt: Date.now(),
          })
          .onConflictDoNothing();
      }
      autoApproved += 1;
    }
  }

  return { autoApproved, queuedForModeration };
}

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
  const session = await getSession();
  const token = session?.token;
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

    // Scan `topic:mergepulse` repos (trusted orgs auto-approve; others enter moderation queue)
    const topicScan = await scanMergePulseTaggedRepos(token);

    await db
      .update(syncRuns)
      .set({
        status: "success",
        itemsProcessed: enrichedCount + topicScan.autoApproved,
        rateLimitRemaining,
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));

    return NextResponse.json({
      ok: true,
      source: discoverySource,
      enriched: enrichedCount + topicScan.autoApproved,
      queuedForModeration: topicScan.queuedForModeration,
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
