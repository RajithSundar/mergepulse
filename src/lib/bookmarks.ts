import { and, desc, eq, inArray } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import {
  repositories,
  repoTopics,
  repoDailyActivity,
  userBookmarks,
} from "@/db/schema";
import type { RepoListItem } from "./queries";

export async function listBookmarkedRepoIds(login: string): Promise<string[]> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select({ repoId: userBookmarks.repoId })
    .from(userBookmarks)
    .where(eq(userBookmarks.login, login.toLowerCase()))
    .orderBy(desc(userBookmarks.createdAt));

  return rows.map((r) => r.repoId);
}

export async function listBookmarkedRepos(
  login: string
): Promise<Array<RepoListItem & { savedAt: number }>> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select({
      repo: repositories,
      savedAt: userBookmarks.createdAt,
    })
    .from(userBookmarks)
    .innerJoin(repositories, eq(userBookmarks.repoId, repositories.id))
    .where(eq(userBookmarks.login, login.toLowerCase()))
    .orderBy(desc(userBookmarks.createdAt));

  if (rows.length === 0) return [];

  const repoIds = rows.map((r) => r.repo.id);
  const [topicRows, dailyRows] = await Promise.all([
    db
      .select({ repoId: repoTopics.repoId, topic: repoTopics.topic })
      .from(repoTopics)
      .where(inArray(repoTopics.repoId, repoIds)),
    db
      .select({
        repoId: repoDailyActivity.repoId,
        date: repoDailyActivity.date,
        count: repoDailyActivity.humanMergedCount,
      })
      .from(repoDailyActivity)
      .where(inArray(repoDailyActivity.repoId, repoIds)),
  ]);

  const topicsByRepo = new Map<string, string[]>();
  for (const t of topicRows) {
    const arr = topicsByRepo.get(t.repoId) ?? [];
    arr.push(t.topic);
    topicsByRepo.set(t.repoId, arr);
  }

  const dailyByRepo = new Map<string, Map<string, number>>();
  for (const d of dailyRows) {
    let map = dailyByRepo.get(d.repoId);
    if (!map) {
      map = new Map<string, number>();
      dailyByRepo.set(d.repoId, map);
    }
    map.set(d.date, d.count);
  }

  const dayKeys: string[] = [];
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    dayKeys.push(new Date(now - i * 86_400_000).toISOString().slice(0, 10));
  }

  return rows.map(({ repo, savedAt }) => {
    const counts = dailyByRepo.get(repo.id);
    const sparkline = dayKeys.map((day) => counts?.get(day) ?? 0);
    return {
      ...repo,
      topics: topicsByRepo.get(repo.id) ?? [],
      sparkline,
      savedAt,
    };
  });
}

export async function toggleBookmark(
  login: string,
  repoId: string
): Promise<{ saved: boolean }> {
  await ensureSchema();
  const db = getDb();
  const normalizedLogin = login.toLowerCase();
  const normalizedRepoId = repoId.toLowerCase();

  const existing = await db
    .select({ repoId: userBookmarks.repoId })
    .from(userBookmarks)
    .where(
      and(
        eq(userBookmarks.login, normalizedLogin),
        eq(userBookmarks.repoId, normalizedRepoId)
      )
    )
    .limit(1);

  if (existing.length > 0) {
    await db
      .delete(userBookmarks)
      .where(
        and(
          eq(userBookmarks.login, normalizedLogin),
          eq(userBookmarks.repoId, normalizedRepoId)
        )
      );
    return { saved: false };
  }

  await db
    .insert(userBookmarks)
    .values({
      login: normalizedLogin,
      repoId: normalizedRepoId,
      createdAt: Date.now(),
    })
    .onConflictDoNothing();

  return { saved: true };
}
