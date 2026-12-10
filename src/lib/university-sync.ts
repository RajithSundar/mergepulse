import { eq, sql, asc } from "drizzle-orm";
import { getDb } from "@/db";
import { universities, repoUniversities } from "@/db/schema";
import { enrichRepoBatch } from "@/lib/github";
import { ensureUniversitiesSeeded } from "@/lib/universities";

export interface UniversitySyncSummary {
  universitiesScanned: number;
  reposSynced: number;
  rateLimitRemaining: number | null;
}

/**
 * Discovers and enriches active public repositories from known university GitHub
 * organizations in `universities.github_orgs`, prioritizing universities that
 * currently have the fewest (especially 0) synced repositories.
 *
 * Results are written globally into `repositories` and `repo_universities` so
 * every MergeTank visitor immediately sees populated university hubs.
 */
export async function syncUniversityOrgsBatch(
  token: string,
  options?: {
    maxUniversities?: number;
    maxReposTotal?: number;
    maxReposPerUni?: number;
  }
): Promise<UniversitySyncSummary> {
  await ensureUniversitiesSeeded();
  const db = getDb();

  const maxUniversities = options?.maxUniversities ?? 8;
  const maxReposTotal = options?.maxReposTotal ?? 20;
  const maxReposPerUni = options?.maxReposPerUni ?? 4;

  // Prioritize universities with 0 repos first, then fewest repos, then by rank
  const uniRows = await db
    .select({
      slug: universities.slug,
      shortName: universities.shortName,
      githubOrgs: universities.githubOrgs,
      repoCount: sql<number>`count(${repoUniversities.repoId})`,
    })
    .from(universities)
    .leftJoin(
      repoUniversities,
      eq(universities.slug, repoUniversities.universitySlug)
    )
    .groupBy(universities.slug)
    .orderBy(
      asc(sql`count(${repoUniversities.repoId})`),
      asc(universities.rankingPosition)
    )
    .limit(maxUniversities);

  const existingLinks = await db
    .select({
      repoId: repoUniversities.repoId,
      universitySlug: repoUniversities.universitySlug,
    })
    .from(repoUniversities);

  const existingLinkKeys = new Set(
    existingLinks.map((l) => `${l.universitySlug}::${l.repoId.toLowerCase()}`)
  );

  const discovered: Array<{
    owner: string;
    name: string;
    fullName: string;
    universitySlug: string;
  }> = [];
  const seenRepos = new Set<string>();

  for (const uni of uniRows) {
    if (discovered.length >= maxReposTotal) break;

    let orgs: string[] = [];
    try {
      orgs = JSON.parse(uni.githubOrgs) as string[];
    } catch {
      orgs = [];
    }
    if (orgs.length === 0) continue;

    const orgClauses = orgs.map((org) => `org:${org}`).join(" ");
    const searchQueries: string[] = [];
    if (orgClauses) {
      searchQueries.push(
        `${orgClauses} is:public archived:false sort:updated-desc`
      );
    }
    searchQueries.push(
      `"${uni.shortName}" is:public archived:false stars:>5 sort:updated-desc`
    );

    let addedForUni = 0;
    for (const searchQuery of searchQueries) {
      if (addedForUni >= maxReposPerUni || discovered.length >= maxReposTotal) {
        break;
      }

      const gql = `query {
        search(query: ${JSON.stringify(searchQuery)}, type: REPOSITORY, first: 15) {
          nodes {
            ... on Repository {
              nameWithOwner
              isFork
            }
          }
        }
      }`;

      try {
        const res = await fetch("https://api.github.com/graphql", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
            "User-Agent": "MergeTank/0.1",
          },
          body: JSON.stringify({ query: gql }),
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
          const lower = n.nameWithOwner.toLowerCase();
          if (existingLinkKeys.has(`${uni.slug}::${lower}`)) continue;
          if (seenRepos.has(lower)) continue;

          const [owner, name] = n.nameWithOwner.split("/");
          if (!owner || !name) continue;

          seenRepos.add(lower);
          discovered.push({
            owner,
            name,
            fullName: n.nameWithOwner,
            universitySlug: uni.slug,
          });
          addedForUni += 1;
          if (
            addedForUni >= maxReposPerUni ||
            discovered.length >= maxReposTotal
          ) {
            break;
          }
        }
      } catch {
        continue;
      }
    }
  }

  let reposSynced = 0;
  let rateLimitRemaining: number | null = null;

  for (let i = 0; i < discovered.length; i += 10) {
    const batch = discovered.slice(i, i + 10);
    const { results, rateLimitRemaining: rem } = await enrichRepoBatch(
      batch.map(({ owner, name }) => ({ owner, name })),
      token
    );
    rateLimitRemaining = rem;

    const slugByRepo = new Map(
      batch.map((b) => [b.fullName.toLowerCase(), b.universitySlug])
    );

    const now = Date.now();
    for (const r of results) {
      const uniSlug = slugByRepo.get(r.fullName.toLowerCase());
      if (!uniSlug) continue;
      await db
        .insert(repoUniversities)
        .values({
          repoId: r.fullName.toLowerCase(),
          universitySlug: uniSlug,
          submittedBy: "campus-auto-sync",
          createdAt: now,
        })
        .onConflictDoNothing();
      reposSynced += 1;
    }

    if (rem !== null && rem < 100) break;
  }

  return {
    universitiesScanned: uniRows.length,
    reposSynced,
    rateLimitRemaining,
  };
}
