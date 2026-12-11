import {
  and,
  asc,
  desc,
  eq,
  gte,
  inArray,
  isNotNull,
  like,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import { getDb, ensureSchema } from "@/db";
import * as schema from "@/db/schema";
import { cached } from "./cache";
import {
  repositories,
  repoTopics,
  repoDailyActivity,
  repoPrSamples,
  syncRuns,
} from "@/db/schema";

export type RepoSort =
  | "velocity"
  | "recently_merged"
  | "merged_30d"
  | "external_merged_30d"
  | "fastest_merge"
  | "external_rate"
  | "stars";

export interface RepoSearchParams {
  q?: string;
  language?: string;
  topic?: string;
  minScore?: number;
  minExternalMerged?: number;
  minExternalRate?: number; // 0..100
  maxMergeHours?: number;
  mergedWithinDays?: number;
  minStars?: number;
  maxStars?: number;
  goodFirstIssuesOnly?: boolean;
  hideBotHeavy?: boolean;
  sort?: RepoSort;
  page?: number;
  limit?: number;
}

export interface RepoListItem {
  id: string;
  owner: string;
  name: string;
  fullName: string;
  description: string | null;
  htmlUrl: string;
  primaryLanguage: string | null;
  license: string | null;
  stars: number;
  forks: number;
  goodFirstIssueCount: number;
  helpWantedCount: number;
  hasContributingGuide: boolean;
  mergedPrs30d: number;
  externalMergedPrs30d: number;
  externalMergeRate: number;
  medianMergeHours: number | null;
  p90MergeHours: number | null;
  uniqueExternalContributors30d: number;
  botPrRatio: number;
  velocityScore: number;
  lastPrMergedAt: number | null;
  topics: string[];
  sparkline: number[];
}

export interface RepoSearchResponse {
  items: RepoListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function searchRepositories(
  params: RepoSearchParams,
  dbOverride?: LibSQLDatabase<typeof schema>
): Promise<RepoSearchResponse> {
  if (!dbOverride) await ensureSchema();
  const db = dbOverride ?? getDb();

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(60, Math.max(1, params.limit ?? 24));
  const offset = (page - 1) * limit;

  const conditions: SQL[] = [eq(repositories.isArchived, false)];

  if (params.q && params.q.trim()) {
    const pattern = `%${params.q.trim().toLowerCase()}%`;
    conditions.push(
      or(
        like(sql`lower(${repositories.fullName})`, pattern),
        like(sql`lower(coalesce(${repositories.description}, ''))`, pattern)
      )!
    );
  }

  if (params.language && params.language.trim()) {
    conditions.push(
      eq(
        sql`lower(${repositories.primaryLanguage})`,
        params.language.trim().toLowerCase()
      )
    );
  }

  if (params.topic && params.topic.trim()) {
    const topicVal = params.topic.trim().toLowerCase();
    const matchingTopicRows = await db
      .select({ repoId: repoTopics.repoId })
      .from(repoTopics)
      .where(eq(repoTopics.topic, topicVal));
    const ids = matchingTopicRows.map((r) => r.repoId);
    if (ids.length === 0) {
      return { items: [], total: 0, page, limit, totalPages: 0 };
    }
    conditions.push(inArray(repositories.id, ids));
  }

  if (params.minScore !== undefined && params.minScore > 0) {
    conditions.push(gte(repositories.velocityScore, params.minScore));
  }

  if (params.minExternalMerged !== undefined && params.minExternalMerged > 0) {
    conditions.push(
      gte(repositories.externalMergedPrs30d, params.minExternalMerged)
    );
  }

  if (params.minExternalRate !== undefined && params.minExternalRate > 0) {
    conditions.push(
      gte(repositories.externalMergeRate, params.minExternalRate / 100)
    );
  }

  if (params.maxMergeHours !== undefined && params.maxMergeHours > 0) {
    conditions.push(isNotNull(repositories.medianMergeHours));
    conditions.push(lte(repositories.medianMergeHours, params.maxMergeHours));
  }

  if (params.mergedWithinDays !== undefined && params.mergedWithinDays > 0) {
    const cutoff = Date.now() - params.mergedWithinDays * 86_400_000;
    conditions.push(isNotNull(repositories.lastPrMergedAt));
    conditions.push(gte(repositories.lastPrMergedAt, cutoff));
  }

  if (params.minStars !== undefined && params.minStars > 0) {
    conditions.push(gte(repositories.stars, params.minStars));
  }

  if (params.maxStars !== undefined && params.maxStars > 0) {
    conditions.push(lte(repositories.stars, params.maxStars));
  }

  if (params.goodFirstIssuesOnly) {
    conditions.push(gte(repositories.goodFirstIssueCount, 1));
  }

  if (params.hideBotHeavy) {
    conditions.push(lte(repositories.botPrRatio, 0.45));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  let orderByClauses;
  switch (params.sort) {
    case "recently_merged":
      orderByClauses = [
        sql`CASE WHEN ${repositories.lastPrMergedAt} IS NULL THEN 1 ELSE 0 END`,
        desc(repositories.lastPrMergedAt),
        desc(repositories.mergedPrs30d),
      ];
      break;
    case "merged_30d":
      orderByClauses = [
        desc(repositories.mergedPrs30d),
        desc(repositories.velocityScore),
      ];
      break;
    case "external_merged_30d":
      orderByClauses = [
        desc(repositories.externalMergedPrs30d),
        desc(repositories.velocityScore),
      ];
      break;
    case "fastest_merge":
      orderByClauses = [
        sql`CASE WHEN ${repositories.medianMergeHours} IS NULL THEN 1 ELSE 0 END`,
        asc(repositories.medianMergeHours),
        desc(repositories.velocityScore),
      ];
      break;
    case "external_rate":
      orderByClauses = [
        desc(repositories.externalMergeRate),
        desc(repositories.externalMergedPrs30d),
      ];
      break;
    case "stars":
      orderByClauses = [desc(repositories.stars)];
      break;
    case "velocity":
    default:
      orderByClauses = [
        desc(repositories.velocityScore),
        desc(repositories.externalMergedPrs30d),
      ];
      break;
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(repositories)
    .where(whereClause);

  const total = Number(count ?? 0);
  if (total === 0) {
    return { items: [], total: 0, page, limit, totalPages: 0 };
  }

  const rows = await db
    .select()
    .from(repositories)
    .where(whereClause)
    .orderBy(...orderByClauses)
    .limit(limit)
    .offset(offset);

  const repoIds = rows.map((r) => r.id);

  const [topicRows, dailyRows] = await Promise.all([
    db.select().from(repoTopics).where(inArray(repoTopics.repoId, repoIds)),
    db
      .select()
      .from(repoDailyActivity)
      .where(inArray(repoDailyActivity.repoId, repoIds))
      .orderBy(asc(repoDailyActivity.date)),
  ]);

  const topicsByRepo = new Map<string, string[]>();
  for (const t of topicRows) {
    const arr = topicsByRepo.get(t.repoId) ?? [];
    arr.push(t.topic);
    topicsByRepo.set(t.repoId, arr);
  }

  const sparkByRepo = new Map<string, number[]>();
  for (const d of dailyRows) {
    const arr = sparkByRepo.get(d.repoId) ?? [];
    arr.push(d.humanMergedCount);
    sparkByRepo.set(d.repoId, arr);
  }

  const items: RepoListItem[] = rows.map((r) => ({
    id: r.id,
    owner: r.owner,
    name: r.name,
    fullName: r.fullName,
    description: r.description,
    htmlUrl: r.htmlUrl,
    primaryLanguage: r.primaryLanguage,
    license: r.license,
    stars: r.stars,
    forks: r.forks,
    goodFirstIssueCount: r.goodFirstIssueCount,
    helpWantedCount: r.helpWantedCount,
    hasContributingGuide: r.hasContributingGuide,
    mergedPrs30d: r.mergedPrs30d,
    externalMergedPrs30d: r.externalMergedPrs30d,
    externalMergeRate: r.externalMergeRate,
    medianMergeHours: r.medianMergeHours,
    p90MergeHours: r.p90MergeHours,
    uniqueExternalContributors30d: r.uniqueExternalContributors30d,
    botPrRatio: r.botPrRatio,
    velocityScore: r.velocityScore,
    lastPrMergedAt: r.lastPrMergedAt,
    topics: (topicsByRepo.get(r.id) ?? []).slice(0, 5),
    sparkline: (sparkByRepo.get(r.id) ?? []).slice(-14),
  }));

  return {
    items,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

export async function getRepositoryDetail(
  owner: string,
  name: string,
  dbOverride?: LibSQLDatabase<typeof schema>
) {
  if (!dbOverride) await ensureSchema();
  const db = dbOverride ?? getDb();
  const repoId = `${owner}/${name}`.toLowerCase();

  const [repo] = await db
    .select()
    .from(repositories)
    .where(eq(repositories.id, repoId))
    .limit(1);

  if (!repo) return null;

  const [topics, dailyActivity, prSamples] = await Promise.all([
    db.select().from(repoTopics).where(eq(repoTopics.repoId, repoId)),
    db
      .select()
      .from(repoDailyActivity)
      .where(eq(repoDailyActivity.repoId, repoId))
      .orderBy(asc(repoDailyActivity.date)),
    db
      .select()
      .from(repoPrSamples)
      .where(eq(repoPrSamples.repoId, repoId))
      .orderBy(desc(repoPrSamples.mergedAt)),
  ]);

  return {
    ...repo,
    topics: topics.map((t) => t.topic),
    dailyActivity,
    prSamples,
  };
}

export async function getIndexMeta(dbOverride?: LibSQLDatabase<typeof schema>) {
  if (dbOverride) {
    return loadIndexMeta(dbOverride);
  }
  return cached("meta:index", 60_000, async () => {
    await ensureSchema();
    return loadIndexMeta(getDb());
  });
}

async function loadIndexMeta(db: LibSQLDatabase<typeof schema>) {

  const [totals, languages, topics, latestRun] = await Promise.all([
    db
      .select({
        totalRepos: sql<number>`count(*)`,
        totalMerged30d: sql<number>`coalesce(sum(${repositories.mergedPrs30d}), 0)`,
        totalExternalMerged30d: sql<number>`coalesce(sum(${repositories.externalMergedPrs30d}), 0)`,
      })
      .from(repositories)
      .where(eq(repositories.isArchived, false)),
    db
      .select({
        language: repositories.primaryLanguage,
        count: sql<number>`count(*)`,
      })
      .from(repositories)
      .where(
        and(
          eq(repositories.isArchived, false),
          isNotNull(repositories.primaryLanguage)
        )
      )
      .groupBy(repositories.primaryLanguage)
      .orderBy(desc(sql`count(*)`))
      .limit(16),
    db
      .select({
        topic: repoTopics.topic,
        count: sql<number>`count(*)`,
      })
      .from(repoTopics)
      .groupBy(repoTopics.topic)
      .orderBy(desc(sql`count(*)`))
      .limit(20),
    db
      .select()
      .from(syncRuns)
      .where(eq(syncRuns.status, "success"))
      .orderBy(desc(syncRuns.finishedAt))
      .limit(1),
  ]);

  return {
    totalRepos: Number(totals[0]?.totalRepos ?? 0),
    totalMerged30d: Number(totals[0]?.totalMerged30d ?? 0),
    totalExternalMerged30d: Number(totals[0]?.totalExternalMerged30d ?? 0),
    languages: languages
      .filter((l) => l.language !== null)
      .map((l) => ({ language: l.language!, count: Number(l.count) })),
    topics: topics.map((t) => ({ topic: t.topic, count: Number(t.count) })),
    lastSyncedAt: latestRun[0]?.finishedAt ?? null,
    lastSyncStage: latestRun[0]?.stage ?? null,
  };
}
