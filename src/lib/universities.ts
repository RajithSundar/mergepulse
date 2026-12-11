import { eq, sql, asc, desc } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import {
  universities,
  repoUniversities,
  repositories,
  repoTopics,
  repoDailyActivity,
} from "@/db/schema";
import type { RepoListItem } from "./queries";
import { cached } from "./cache";
import catalogJson from "../../data-catalog/universities.json";

export interface UniversitySeed {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  rankingCategory: "NIRF India" | "Global" | "Community";
  rankingPosition: number;
  domain: string;
  githubOrgs: string[];
}

export const UNIVERSITY_CATALOG: UniversitySeed[] =
  catalogJson as UniversitySeed[];

let seedPromise: Promise<void> | null = null;

export async function ensureUniversitiesSeeded() {
  await ensureSchema();
  if (!seedPromise) {
    seedPromise = (async () => {
      const db = getDb();
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)` })
        .from(universities);
      if (Number(count ?? 0) >= UNIVERSITY_CATALOG.length) {
        return;
      }

      await Promise.all(
        UNIVERSITY_CATALOG.map((u) =>
          db
            .insert(universities)
            .values({
              slug: u.slug,
              name: u.name,
              shortName: u.shortName,
              country: u.country,
              rankingCategory: u.rankingCategory,
              rankingPosition: u.rankingPosition,
              domain: u.domain,
              githubOrgs: JSON.stringify(u.githubOrgs),
            })
            .onConflictDoUpdate({
              target: universities.slug,
              set: {
                name: u.name,
                shortName: u.shortName,
                country: u.country,
                rankingCategory: u.rankingCategory,
                rankingPosition: u.rankingPosition,
                domain: u.domain,
                githubOrgs: JSON.stringify(u.githubOrgs),
              },
            })
        )
      );
    })().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

export interface UniversitySummary {
  slug: string;
  name: string;
  shortName: string;
  country: string;
  rankingCategory: string;
  rankingPosition: number;
  domain: string;
  githubOrgs: string[];
  repoCount: number;
  mergedPrs30d: number;
}

export async function listUniversities(options?: {
  q?: string;
  category?: string;
}): Promise<UniversitySummary[]> {
  let items: UniversitySummary[] = await cached("unis:all", 60_000, async () => {
    await ensureUniversitiesSeeded();
    const db = getDb();

    const rows = await db
      .select({
        slug: universities.slug,
        name: universities.name,
        shortName: universities.shortName,
        country: universities.country,
        rankingCategory: universities.rankingCategory,
        rankingPosition: universities.rankingPosition,
        domain: universities.domain,
        githubOrgs: universities.githubOrgs,
        repoCount: sql<number>`count(${repoUniversities.repoId})`,
        mergedPrs30d: sql<number>`coalesce(sum(${repositories.mergedPrs30d}), 0)`,
      })
      .from(universities)
      .leftJoin(
        repoUniversities,
        eq(universities.slug, repoUniversities.universitySlug)
      )
      .leftJoin(repositories, eq(repoUniversities.repoId, repositories.id))
      .groupBy(universities.slug)
      .orderBy(asc(universities.rankingCategory), asc(universities.rankingPosition));

    return rows.map((r) => ({
      slug: r.slug,
      name: r.name,
      shortName: r.shortName,
      country: r.country,
      rankingCategory: r.rankingCategory,
      rankingPosition: r.rankingPosition,
      domain: r.domain,
      githubOrgs: safeParseArray(r.githubOrgs),
      repoCount: Number(r.repoCount ?? 0),
      mergedPrs30d: Number(r.mergedPrs30d ?? 0),
    }));
  });

  if (options?.category && options.category !== "all") {
    items = items.filter(
      (u) => u.rankingCategory.toLowerCase() === options.category!.toLowerCase()
    );
  }

  if (options?.q && options.q.trim()) {
    const needle = options.q.trim().toLowerCase();
    items = items.filter(
      (u) =>
        u.name.toLowerCase().includes(needle) ||
        u.shortName.toLowerCase().includes(needle) ||
        u.country.toLowerCase().includes(needle) ||
        u.domain.toLowerCase().includes(needle) ||
        u.githubOrgs.some((o) => o.toLowerCase().includes(needle))
    );
  }

  return items;
}

export async function getUniversityDetail(slug: string): Promise<{
  university: UniversitySummary;
  repos: RepoListItem[];
} | null> {
  await ensureUniversitiesSeeded();
  const db = getDb();

  const [uni] = await db
    .select()
    .from(universities)
    .where(eq(universities.slug, slug))
    .limit(1);

  if (!uni) return null;

  const repoRows = await db
    .select({ repo: repositories })
    .from(repoUniversities)
    .innerJoin(repositories, eq(repoUniversities.repoId, repositories.id))
    .where(eq(repoUniversities.universitySlug, slug))
    .orderBy(desc(repositories.velocityScore), desc(repositories.lastPrMergedAt));

  const repos: RepoListItem[] = [];
  for (const { repo: r } of repoRows) {
    const [topics, daily] = await Promise.all([
      db.select().from(repoTopics).where(eq(repoTopics.repoId, r.id)),
      db
        .select()
        .from(repoDailyActivity)
        .where(eq(repoDailyActivity.repoId, r.id))
        .orderBy(asc(repoDailyActivity.date)),
    ]);

    repos.push({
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
      topics: topics.map((t) => t.topic).slice(0, 5),
      sparkline: daily.map((d) => d.humanMergedCount).slice(-14),
    });
  }

  const totalMerged = repos.reduce((sum, r) => sum + r.mergedPrs30d, 0);

  return {
    university: {
      slug: uni.slug,
      name: uni.name,
      shortName: uni.shortName,
      country: uni.country,
      rankingCategory: uni.rankingCategory,
      rankingPosition: uni.rankingPosition,
      domain: uni.domain,
      githubOrgs: safeParseArray(uni.githubOrgs),
      repoCount: repos.length,
      mergedPrs30d: totalMerged,
    },
    repos,
  };
}

function safeParseArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}
