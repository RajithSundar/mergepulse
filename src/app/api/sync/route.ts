import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { and, desc, eq, gt, isNull, lt, or } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  repoCandidates,
  repositories,
  repoSubmissions,
  repoUniversities,
  syncRuns,
} from "@/db/schema";
import { enrichRepoBatch } from "@/lib/github";
import {
  extractUniversitySlugFromTopics,
  isTrustedCampusOrg,
} from "@/lib/university-matching";
import { syncUniversityOrgsBatch } from "@/lib/university-sync";
import { invalidateCache } from "@/lib/cache";

export const maxDuration = 60;

/**
 * Single GraphQL query to discover all public repos tagged with `topic:mergetank`.
 * Trusted campus orgs auto-approve into their university hub; individual student repos
 * enter the `repo_submissions` moderation queue (skipping already-reviewed repos).
 */
async function scanMergeTankTaggedRepos(token: string) {
  const query = `query {
    search(query: "topic:mergetank is:public archived:false sort:updated-desc", type: REPOSITORY, first: 50) {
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
      "User-Agent": "MergeTank/0.1",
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
          ? `Detected via GitHub topics: mergetank + mergetank-${uniSlug}`
          : "Detected via GitHub topic: mergetank",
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
    `topic:mergetank is:public archived:false sort:updated-desc`,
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
        "User-Agent": "MergeTank/0.1",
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

  let limit = 20;
  let mode: "manual" | "auto" = "manual";
  try {
    const body = (await req.json()) as {
      limit?: number;
      mode?: "manual" | "auto";
    };
    if (body.limit && body.limit >= 5 && body.limit <= 40) limit = body.limit;
    if (body.mode === "auto") mode = "auto";
  } catch {
    // defaults are fine
  }

  await ensureSchema();
  const db = getDb();
  const startedAt = Date.now();

  // For automatic sign-in syncs, skip if another user already synced fresh repos within the last 5 minutes
  if (mode === "auto") {
    const fiveMinAgo = startedAt - 5 * 60_000;
    const recentRun = await db
      .select({ id: syncRuns.id, itemsProcessed: syncRuns.itemsProcessed })
      .from(syncRuns)
      .where(
        and(
          eq(syncRuns.status, "success"),
          gt(syncRuns.finishedAt, fiveMinAgo)
        )
      )
      .orderBy(desc(syncRuns.finishedAt))
      .limit(1);

    if (recentRun.length > 0) {
      return NextResponse.json({
        ok: true,
        skipped: true,
        source: "shared-cache",
        enriched: 0,
      });
    }
  }

  const runId = crypto.randomUUID();
  const staleCutoff = startedAt - 24 * 3_600_000;

  await db.insert(syncRuns).values({
    id: runId,
    stage: "enrich",
    status: "running",
    itemsProcessed: 0,
    startedAt,
  });

  try {
    // 1. Pull unenriched or stale candidates already in repo_candidates
    const queued = await db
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

    let discoverySource: "gharchive-queue" | "github-search" =
      "gharchive-queue";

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

    // 2. Always top up with fresh live GitHub Search repos (fast, <1s, avoids 100MB GH Archive timeouts in web requests)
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
        discoverySource = "github-search";
        targets = [...targets, ...extra];
      }
    }

    // 3. Enrich in batches of 10 via GitHub GraphQL (stored globally in Turso for all users)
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
      await Promise.all(
        batch.map((item) =>
          db
            .update(repoCandidates)
            .set({ lastEnrichedAt: now })
            .where(eq(repoCandidates.fullName, item.fullName))
        )
      );

      if (rem !== null && rem < 100) break;
    }

    // Scan `topic:mergetank` repos (trusted orgs auto-approve; others enter moderation queue)
    const topicScan = await scanMergeTankTaggedRepos(token);

    // Sync active repos from known university GitHub organizations (prioritizing universities with 0 repos)
    const uniSync = await syncUniversityOrgsBatch(token, {
      maxUniversities: 8,
      maxReposTotal: 16,
      maxReposPerUni: 3,
    });
    if (uniSync.rateLimitRemaining !== null) {
      rateLimitRemaining = uniSync.rateLimitRemaining;
    }

    const totalEnriched =
      enrichedCount + topicScan.autoApproved + uniSync.reposSynced;

    await db
      .update(syncRuns)
      .set({
        status: "success",
        itemsProcessed: totalEnriched,
        rateLimitRemaining,
        finishedAt: Date.now(),
      })
      .where(eq(syncRuns.id, runId));

    invalidateCache();

    return NextResponse.json({
      ok: true,
      source: discoverySource,
      enriched: totalEnriched,
      universityReposSynced: uniSync.reposSynced,
      universitiesScanned: uniSync.universitiesScanned,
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
