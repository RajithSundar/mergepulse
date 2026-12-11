import { desc, eq, inArray } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import {
  repositories,
  repoTopics,
  repoDailyActivity,
  repoDeepProfiles,
  userBookmarks,
  userTrackedRepos,
  userInterestProfiles,
} from "@/db/schema";
import { inspectRepoDeep } from "./repo-inspect";
import { extractKeywords } from "./similarity";
import { cached } from "./cache";
import type { RepoListItem } from "./queries";

export interface UserInterestProfile {
  login: string;
  /** Weighted language affinity map (normalized 0..1), e.g. { typescript: 0.6, python: 0.3 } */
  languages: Record<string, number>;
  topics: string[];
  dependencies: string[];
  archTags: string[];
  keywords: string[];
  reposAnalyzed: number;
  updatedAt: number;
}

export interface PersonalizedRepoItem extends RepoListItem {
  personalFitScore?: number;
  matchReason?: string;
}

const GENERIC_DEPS = new Set([
  "npm:typescript",
  "npm:eslint",
  "npm:prettier",
  "npm:@types/node",
  "npm:@types/react",
  "npm:@types/react-dom",
  "py:pytest",
  "py:black",
  "py:ruff",
  "py:requires",
  "py:license-files",
  "py:build-backend",
  "py:requires-python",
  "py:setuptools",
  "py:hatchling",
  "py:poetry-core",
  "py:flit-core",
  "py:wheel",
]);

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function topKeys(counts: Map<string, number>, limit: number): string[] {
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([k]) => k);
}

/**
 * Learns a developer's technical profile from:
 *  1. Their own public GitHub repositories (languages, topics, + deep README/dependency inspection on top 4)
 *  2. Repos they bookmarked/saved on MergeTank (explicit likes — weighted 1.5x!)
 *  3. Repos they clicked/tracked to contribute to (implicit contribution intent — weighted 1.5x!)
 */
export async function buildAndSaveUserInterestProfile(
  login: string,
  githubToken?: string | null
): Promise<UserInterestProfile> {
  await ensureSchema();
  const db = getDb();
  const normalizedLogin = login.toLowerCase();

  const langWeights = new Map<string, number>();
  const topicWeights = new Map<string, number>();
  const depWeights = new Map<string, number>();
  const archWeights = new Map<string, number>();
  const kwWeights = new Map<string, number>();

  const bump = (map: Map<string, number>, key: string | null | undefined, w: number) => {
    if (!key) return;
    const k = key.toLowerCase().trim();
    if (!k) return;
    map.set(k, (map.get(k) ?? 0) + w);
  };

  let reposAnalyzed = 0;

  // 1. User's own GitHub repositories (what they build!)
  if (githubToken) {
    try {
      const res = await fetch(
        "https://api.github.com/user/repos?sort=updated&per_page=20&type=owner",
        {
          headers: {
            Authorization: `Bearer ${githubToken}`,
            Accept: "application/vnd.github+json",
            "User-Agent": "MergeTank/1.0",
          },
          signal: AbortSignal.timeout(5000),
          cache: "no-store",
        }
      );
      if (res.ok) {
        const ghRepos = (await res.json()) as Array<{
          full_name: string;
          name: string;
          description: string | null;
          language: string | null;
          topics?: string[];
          fork: boolean;
          private: boolean;
        }>;
        const ownRepos = ghRepos.filter((r) => !r.fork).slice(0, 14);
        reposAnalyzed += ownRepos.length;

        for (let i = 0; i < ownRepos.length; i++) {
          const r = ownRepos[i];
          // More recently updated repos carry slightly higher weight
          const recencyW = i < 5 ? 1.4 : 1.0;
          bump(langWeights, r.language, recencyW);
          for (const t of r.topics ?? []) bump(topicWeights, t, recencyW * 1.2);
          for (const kw of extractKeywords(`${r.name} ${r.description ?? ""}`)) {
            bump(kwWeights, kw, recencyW * 0.7);
          }
        }

        // Deeply inspect their top 4 public repos (package.json / pyproject / Cargo / README)
        const publicTop = ownRepos.filter((r) => !r.private).slice(0, 4);
        const deepResults = await Promise.all(
          publicTop.map((r) => inspectRepoDeep(r.full_name))
        );
        for (const deep of deepResults) {
          for (const d of deep.dependencies) {
            bump(depWeights, d, GENERIC_DEPS.has(d) ? 0.35 : 1.5);
          }
          for (const a of deep.archTags) bump(archWeights, a, 1.2);
          for (const kw of extractKeywords(deep.readmeExcerpt.slice(0, 500))) {
            bump(kwWeights, kw, 0.5);
          }
        }
      }
    } catch {
      // Fall back gracefully to bookmarks & tracked repos if GitHub API is slow
    }
  }

  // 2. Bookmarked repos & tracked contribution repos in Turso (what they like & contribute to!)
  const [bookmarks, tracked] = await Promise.all([
    db
      .select({ repoId: userBookmarks.repoId })
      .from(userBookmarks)
      .where(eq(userBookmarks.login, normalizedLogin)),
    db
      .select({ repoId: userTrackedRepos.repoId })
      .from(userTrackedRepos)
      .where(eq(userTrackedRepos.login, normalizedLogin)),
  ]);

  const likedRepoIds = Array.from(
    new Set([...bookmarks.map((b) => b.repoId), ...tracked.map((t) => t.repoId)])
  );

  if (likedRepoIds.length > 0) {
    const [likedRepos, likedTopics, likedProfiles] = await Promise.all([
      db
        .select()
        .from(repositories)
        .where(inArray(repositories.id, likedRepoIds)),
      db
        .select()
        .from(repoTopics)
        .where(inArray(repoTopics.repoId, likedRepoIds)),
      db
        .select()
        .from(repoDeepProfiles)
        .where(inArray(repoDeepProfiles.repoId, likedRepoIds)),
    ]);

    reposAnalyzed += likedRepos.length;

    for (const r of likedRepos) {
      bump(langWeights, r.primaryLanguage, 1.6);
      for (const kw of extractKeywords(`${r.name} ${r.description ?? ""}`)) {
        bump(kwWeights, kw, 1.0);
      }
    }
    for (const t of likedTopics) {
      bump(topicWeights, t.topic, 1.6);
    }
    for (const p of likedProfiles) {
      for (const d of safeParseJson<string[]>(p.dependenciesJson, [])) {
        bump(depWeights, d, GENERIC_DEPS.has(d) ? 0.4 : 1.8);
      }
      for (const a of safeParseJson<string[]>(p.archTagsJson, [])) {
        bump(archWeights, a, 1.4);
      }
      for (const kw of extractKeywords(p.readmeExcerpt.slice(0, 400))) {
        bump(kwWeights, kw, 0.5);
      }
    }
  }

  // Normalize language weights to 0..1
  const totalLangW = Array.from(langWeights.values()).reduce((a, b) => a + b, 0);
  const languages: Record<string, number> = {};
  if (totalLangW > 0) {
    for (const [lang, w] of Array.from(langWeights.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)) {
      languages[lang] = Math.round((w / totalLangW) * 1000) / 1000;
    }
  }

  const profile: UserInterestProfile = {
    login: normalizedLogin,
    languages,
    topics: topKeys(topicWeights, 20),
    dependencies: topKeys(depWeights, 30),
    archTags: topKeys(archWeights, 8),
    keywords: topKeys(kwWeights, 35),
    reposAnalyzed,
    updatedAt: Date.now(),
  };

  await db
    .insert(userInterestProfiles)
    .values({
      login: profile.login,
      languagesJson: JSON.stringify(profile.languages),
      topicsJson: JSON.stringify(profile.topics),
      dependenciesJson: JSON.stringify(profile.dependencies),
      archTagsJson: JSON.stringify(profile.archTags),
      keywordsJson: JSON.stringify(profile.keywords),
      reposAnalyzed: profile.reposAnalyzed,
      updatedAt: profile.updatedAt,
    })
    .onConflictDoUpdate({
      target: userInterestProfiles.login,
      set: {
        languagesJson: JSON.stringify(profile.languages),
        topicsJson: JSON.stringify(profile.topics),
        dependenciesJson: JSON.stringify(profile.dependencies),
        archTagsJson: JSON.stringify(profile.archTags),
        keywordsJson: JSON.stringify(profile.keywords),
        reposAnalyzed: profile.reposAnalyzed,
        updatedAt: profile.updatedAt,
      },
    });

  return profile;
}

export async function getUserInterestProfile(
  login: string,
  githubToken?: string | null
): Promise<UserInterestProfile | null> {
  await ensureSchema();
  const db = getDb();
  const rows = await db
    .select()
    .from(userInterestProfiles)
    .where(eq(userInterestProfiles.login, login.toLowerCase()))
    .limit(1);

  const existing = rows[0];
  const staleMs = 24 * 3_600_000;
  if (existing && Date.now() - existing.updatedAt < staleMs) {
    return {
      login: existing.login,
      languages: safeParseJson<Record<string, number>>(existing.languagesJson, {}),
      topics: safeParseJson<string[]>(existing.topicsJson, []),
      dependencies: safeParseJson<string[]>(existing.dependenciesJson, []).filter(
        (d) => !GENERIC_DEPS.has(d)
      ),
      archTags: safeParseJson<string[]>(existing.archTagsJson, []),
      keywords: safeParseJson<string[]>(existing.keywordsJson, []),
      reposAnalyzed: existing.reposAnalyzed,
      updatedAt: existing.updatedAt,
    };
  }

  // First-time or stale: learn their profile automatically
  if (githubToken) {
    return buildAndSaveUserInterestProfile(login, githubToken);
  }
  return null;
}

/**
 * Scores a candidate repo against a learned UserInterestProfile (pure function, unit-testable).
 * Blends Personal Fit (0-55 pts) + ML v2 Velocity Score (0-45 pts) so personalized repos
 * are BOTH relevant to what the user builds AND actively merging external PRs.
 */
export function scoreRepoForUser(
  repo: RepoListItem,
  profile: UserInterestProfile,
  deep?: { readmeExcerpt: string; dependencies: string[]; archTags: string[] }
): { totalScore: number; personalFit: number; reason: string } {
  let fit = 0;
  const reasons: string[] = [];

  // 1. Language affinity (0-18 pts)
  const langKey = repo.primaryLanguage?.toLowerCase().trim() ?? "";
  if (langKey && profile.languages[langKey]) {
    const langPts = Math.min(18, Math.round(10 + profile.languages[langKey] * 14));
    fit += langPts;
    reasons.push(repo.primaryLanguage!);
  }

  // 2. Real dependency stack overlap (0-18 pts)
  const userDeps = new Set(profile.dependencies);
  const sharedDeps: string[] = [];
  for (const d of deep?.dependencies ?? []) {
    if (userDeps.has(d) && !GENERIC_DEPS.has(d)) {
      sharedDeps.push(d.slice(d.indexOf(":") + 1));
    }
  }
  if (sharedDeps.length > 0) {
    fit += Math.min(18, sharedDeps.length * 6);
    reasons.push(`uses ${sharedDeps.slice(0, 2).join(", ")}`);
  }

  // 3. Topic & README concept overlap (0-14 pts)
  const userTopics = new Set(profile.topics);
  const sharedTopics = repo.topics.filter((t) => userTopics.has(t.toLowerCase()));
  if (sharedTopics.length > 0) {
    fit += Math.min(10, sharedTopics.length * 5);
    if (reasons.length < 2) reasons.push(sharedTopics[0]);
  }

  const userKw = new Set(profile.keywords);
  const repoKw = extractKeywords(
    `${repo.name} ${repo.description ?? ""} ${(deep?.readmeExcerpt ?? "").slice(0, 400)}`
  );
  let kwHits = 0;
  for (const k of repoKw) {
    if (userKw.has(k)) kwHits += 1;
  }
  if (kwHits > 0) {
    fit += Math.min(8, kwHits * 2);
  }

  // 4. Architecture match (0-5 pts)
  const userArch = new Set(profile.archTags);
  let archHits = 0;
  for (const a of deep?.archTags ?? []) {
    if (userArch.has(a)) archHits += 1;
  }
  if (archHits > 0) {
    fit += Math.min(5, archHits * 2.5);
  }

  const personalFit = Math.min(55, Math.round(fit));
  const velocityComponent = Math.round((repo.velocityScore / 100) * 45);
  const totalScore = personalFit + velocityComponent;

  const reason =
    reasons.length > 0
      ? `Matches your ${reasons.slice(0, 2).join(" · ")}`
      : "High-velocity match";

  return { totalScore, personalFit, reason };
}

/**
 * Returns top N personalized active repos for the signed-in user's Landing Tank.
 * Draws from the top 250 active repositories (velocityScore >= 40) so every surfaced
 * bubble is genuinely active AND tailored to the user's stack & bookmarks.
 */
export async function getPersonalizedTankRepos(
  login: string,
  githubToken?: string | null,
  limit = 12
): Promise<{
  profile: UserInterestProfile | null;
  repos: PersonalizedRepoItem[];
}> {
  const profile = await getUserInterestProfile(login, githubToken);
  if (
    !profile ||
    (Object.keys(profile.languages).length === 0 &&
      profile.dependencies.length === 0 &&
      profile.topics.length === 0)
  ) {
    return { profile, repos: [] };
  }

  const pool = await cached("tank:pool:250", 60_000, async () => {
    await ensureSchema();
    const db = getDb();

    const candidates = await db
      .select()
      .from(repositories)
      .orderBy(desc(repositories.velocityScore))
      .limit(250);

    const candidateIds = candidates.map((c) => c.id);
    if (candidateIds.length === 0) {
      return {
        candidates: [],
        topicsByRepo: new Map<string, string[]>(),
        deepByRepo: new Map<
          string,
          { readmeExcerpt: string; dependencies: string[]; archTags: string[] }
        >(),
      };
    }

    const [topicRows, deepRows] = await Promise.all([
      db
        .select({ repoId: repoTopics.repoId, topic: repoTopics.topic })
        .from(repoTopics)
        .where(inArray(repoTopics.repoId, candidateIds)),
      db
        .select({
          repoId: repoDeepProfiles.repoId,
          readmeExcerpt: repoDeepProfiles.readmeExcerpt,
          dependenciesJson: repoDeepProfiles.dependenciesJson,
          archTagsJson: repoDeepProfiles.archTagsJson,
        })
        .from(repoDeepProfiles)
        .where(inArray(repoDeepProfiles.repoId, candidateIds)),
    ]);

    const topicsByRepo = new Map<string, string[]>();
    for (const t of topicRows) {
      const arr = topicsByRepo.get(t.repoId) ?? [];
      arr.push(t.topic);
      topicsByRepo.set(t.repoId, arr);
    }

    const deepByRepo = new Map<
      string,
      { readmeExcerpt: string; dependencies: string[]; archTags: string[] }
    >();
    for (const p of deepRows) {
      deepByRepo.set(p.repoId.toLowerCase(), {
        readmeExcerpt: p.readmeExcerpt,
        dependencies: safeParseJson<string[]>(p.dependenciesJson, []),
        archTags: safeParseJson<string[]>(p.archTagsJson, []),
      });
    }

    return { candidates, topicsByRepo, deepByRepo };
  });

  const { candidates, topicsByRepo, deepByRepo } = pool;
  await ensureSchema();
  const db = getDb();

  const normalizedLogin = login.toLowerCase();
  const scored: Array<{
    item: PersonalizedRepoItem;
    totalScore: number;
    personalFit: number;
  }> = [];

  for (const r of candidates) {
    // Don't recommend the user's own repo back to them
    if (r.owner.toLowerCase() === normalizedLogin) continue;
    if (r.isArchived || r.botPrRatio > 0.6) continue;

    const listItem: RepoListItem = {
      ...r,
      topics: topicsByRepo.get(r.id) ?? [],
      sparkline: [],
    };
    const deep = deepByRepo.get(r.id.toLowerCase());
    const { totalScore, personalFit, reason } = scoreRepoForUser(
      listItem,
      profile,
      deep
    );

    scored.push({
      item: {
        ...listItem,
        personalFitScore: personalFit,
        matchReason: reason,
      },
      totalScore,
      personalFit,
    });
  }

  scored.sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.item.velocityScore - a.item.velocityScore;
  });

  const topItems = scored.slice(0, limit).map((s) => s.item);
  if (topItems.length > 0) {
    const topIds = topItems.map((r) => r.id);
    const activityRows = await db
      .select({
        repoId: repoDailyActivity.repoId,
        date: repoDailyActivity.date,
        count: repoDailyActivity.humanMergedCount,
      })
      .from(repoDailyActivity)
      .where(inArray(repoDailyActivity.repoId, topIds));

    const byRepo = new Map<string, Map<string, number>>();
    for (const row of activityRows) {
      let m = byRepo.get(row.repoId);
      if (!m) {
        m = new Map<string, number>();
        byRepo.set(row.repoId, m);
      }
      m.set(row.date, row.count);
    }
    const dayKeys: string[] = [];
    const nowMs = Date.now();
    for (let i = 13; i >= 0; i--) {
      dayKeys.push(new Date(nowMs - i * 86_400_000).toISOString().slice(0, 10));
    }
    for (const item of topItems) {
      const m = byRepo.get(item.id);
      item.sparkline = dayKeys.map((d) => m?.get(d) ?? 0);
    }
  }

  return {
    profile,
    repos: topItems,
  };
}
