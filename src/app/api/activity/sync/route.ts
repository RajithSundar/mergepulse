import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  repositories,
  userContributions,
  userProfiles,
  userTrackedRepos,
} from "@/db/schema";
import { computeActivitySummary, type ActivityPrInput } from "@/lib/activity";
import { syncHallOfFame } from "@/lib/hall-of-fame";

interface SearchPrNode {
  number?: number;
  title?: string;
  url?: string;
  state?: "MERGED" | "OPEN" | "CLOSED";
  createdAt?: string;
  mergedAt?: string | null;
  repository?: {
    nameWithOwner?: string;
    isPrivate?: boolean;
  };
}

export async function POST() {
  const session = await getSession();
  if (!session?.token) {
    return NextResponse.json(
      { error: "Sign in with GitHub first to sync your contribution activity." },
      { status: 401 }
    );
  }

  const now = new Date();
  const since = new Date(now.getTime() - 112 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const searchQuery = `is:pr author:${session.login} created:>=${since} is:public`;
  const gql = `query {
    search(query: ${JSON.stringify(searchQuery)}, type: ISSUE, first: 100) {
      nodes {
        ... on PullRequest {
          number
          title
          url
          state
          createdAt
          mergedAt
          repository {
            nameWithOwner
            isPrivate
          }
        }
      }
    }
  }`;

  try {
    const res = await fetch("https://api.github.com/graphql", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${session.token}`,
        "Content-Type": "application/json",
        "User-Agent": "MergeTank/0.1",
      },
      body: JSON.stringify({ query: gql }),
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `GitHub API returned HTTP ${res.status}` },
        { status: 502 }
      );
    }

    const json = (await res.json()) as {
      data?: { search?: { nodes?: SearchPrNode[] } };
    };

    await ensureSchema();
    const db = getDb();
    const loginKey = session.login.toLowerCase();

    const [trackedRows, indexedRows] = await Promise.all([
      db
        .select({ repoId: userTrackedRepos.repoId })
        .from(userTrackedRepos)
        .where(eq(userTrackedRepos.login, loginKey)),
      db.select({ id: repositories.id }).from(repositories),
    ]);

    const attributedRepos = new Set<string>([
      ...trackedRows.map((r) => r.repoId),
      ...indexedRows.map((r) => r.id),
    ]);

    const prs: ActivityPrInput[] = [];
    for (const n of json.data?.search?.nodes ?? []) {
      if (
        !n.number ||
        !n.title ||
        !n.url ||
        !n.state ||
        !n.createdAt ||
        !n.repository?.nameWithOwner ||
        n.repository.isPrivate
      ) {
        continue;
      }
      const repoId = n.repository.nameWithOwner.toLowerCase();
      prs.push({
        repoFullName: n.repository.nameWithOwner,
        prNumber: n.number,
        title: n.title,
        url: n.url,
        state: n.state,
        createdAt: n.createdAt,
        mergedAt: n.mergedAt ?? null,
        viaMergePulse: attributedRepos.has(repoId),
      });
    }

    const summary = computeActivitySummary(prs, now);

    // Upsert profile summary for leaderboard
    await db
      .insert(userProfiles)
      .values({
        login: loginKey,
        name: session.name ?? session.login,
        avatarUrl: session.avatarUrl,
        mergedPrs90d: summary.mergedPrs90d,
        openPrs90d: summary.openPrs90d,
        mergepulsePrs90d: summary.mergepulsePrs90d,
        currentStreakDays: summary.currentStreakDays,
        longestStreakDays: summary.longestStreakDays,
        activityScore: summary.activityScore,
        lastSyncedAt: now.getTime(),
      })
      .onConflictDoUpdate({
        target: userProfiles.login,
        set: {
          name: session.name ?? session.login,
          avatarUrl: session.avatarUrl,
          mergedPrs90d: summary.mergedPrs90d,
          openPrs90d: summary.openPrs90d,
          mergepulsePrs90d: summary.mergepulsePrs90d,
          currentStreakDays: summary.currentStreakDays,
          longestStreakDays: summary.longestStreakDays,
          activityScore: summary.activityScore,
          lastSyncedAt: now.getTime(),
        },
      });

    // Replace recent contributions for this user
    await db
      .delete(userContributions)
      .where(eq(userContributions.login, loginKey));

    if (prs.length > 0) {
      await db.insert(userContributions).values(
        prs.map((pr) => {
          const eventStr = pr.mergedAt ?? pr.createdAt;
          const ms = Date.parse(eventStr) || now.getTime();
          return {
            id: `${loginKey}:${pr.repoFullName.toLowerCase()}#${pr.prNumber}`,
            login: loginKey,
            repoFullName: pr.repoFullName,
            prNumber: pr.prNumber,
            title: pr.title,
            url: pr.url,
            state: pr.state,
            viaMergePulse: pr.viaMergePulse,
            activityDate: new Date(ms).toISOString().slice(0, 10),
            occurredAt: ms,
          };
        })
      );
    }

    // Check & permanently induct into the Founding 10 Hall of Fame if eligible
    await syncHallOfFame().catch((hofErr) => {
      console.error("[POST /api/activity/sync] hall of fame sync failed", hofErr);
    });

    return NextResponse.json({
      ok: true,
      syncedPrs: prs.length,
      summary,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to sync GitHub activity";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
