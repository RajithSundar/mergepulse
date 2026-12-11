import { NextRequest, NextResponse } from "next/server";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { repositories, repoTopics, repoDeepProfiles } from "@/db/schema";
import {
  extractKeywords,
  scoreRepoSimilarity,
  type SimilarCandidate,
  type SimilarMatch,
} from "@/lib/similarity";
import { inspectRepoDeep } from "@/lib/repo-inspect";
import { cached } from "@/lib/cache";

const searchBodySchema = z.object({
  fullName: z.string().min(1).max(200),
  name: z.string().min(1).max(120),
  description: z.string().max(1000).nullable().optional(),
  primaryLanguage: z.string().max(80).nullable().optional(),
  topics: z.array(z.string().max(60)).max(30).optional().default([]),
  stars: z.number().int().nonnegative().optional(),
});

interface GitHubSearchItem {
  full_name: string;
  name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  html_url: string;
  stargazers_count: number;
  fork: boolean;
}

function safeParseArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeParseEmbedding(raw: string | null | undefined): number[] | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.token) {
    return NextResponse.json(
      { error: "Sign in with GitHub to search for similar repositories." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = searchBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please select a valid repository." },
      { status: 400 }
    );
  }

  // 1. In parallel: deeply inspect the user's seed repo (cached 10m)
  //    AND load pre-parsed Similarity Corpus from single-flight TTL cache (<1ms warm!)
  const [seedDeep, corpus] = await Promise.all([
    inspectRepoDeep(parsed.data.fullName, parsed.data.primaryLanguage),
    cached("similar:corpus", 120_000, async () => {
      await ensureSchema();
      const db = getDb();
      const [indexedRows, topicRows, profileRows] = await Promise.all([
        db.select().from(repositories).orderBy(desc(repositories.velocityScore)),
        db.select().from(repoTopics),
        db.select().from(repoDeepProfiles),
      ]);

      const topicsByRepoId = new Map<string, string[]>();
      for (const row of topicRows) {
        const list = topicsByRepoId.get(row.repoId);
        if (list) list.push(row.topic);
        else topicsByRepoId.set(row.repoId, [row.topic]);
      }

      const profileByRepoId = new Map<
        string,
        {
          readmeExcerpt: string;
          dependencies: string[];
          archTags: string[];
          embedding: number[] | null;
        }
      >();
      for (const p of profileRows) {
        profileByRepoId.set(p.repoId.toLowerCase(), {
          readmeExcerpt: p.readmeExcerpt,
          dependencies: safeParseArray(p.dependenciesJson),
          archTags: safeParseArray(p.archTagsJson),
          embedding: safeParseEmbedding(p.embeddingJson),
        });
      }

      return { indexedRows, topicsByRepoId, profileByRepoId };
    }),
  ]);

  const { indexedRows, topicsByRepoId, profileByRepoId } = corpus;

  const cachedSeedProfile = profileByRepoId.get(
    parsed.data.fullName.toLowerCase()
  );

  const seed = {
    fullName: parsed.data.fullName,
    name: parsed.data.name,
    description: parsed.data.description ?? null,
    primaryLanguage: parsed.data.primaryLanguage ?? null,
    topics: parsed.data.topics ?? [],
    stars: parsed.data.stars ?? null,
    readmeExcerpt:
      seedDeep.readmeExcerpt || cachedSeedProfile?.readmeExcerpt || "",
    dependencies:
      seedDeep.dependencies.length > 0
        ? seedDeep.dependencies
        : (cachedSeedProfile?.dependencies ?? []),
    archTags:
      seedDeep.archTags.length > 0
        ? seedDeep.archTags
        : (cachedSeedProfile?.archTags ?? []),
    embedding: cachedSeedProfile?.embedding ?? null,
  };

  const byKey = new Map<string, SimilarMatch>();

  for (const r of indexedRows) {
    const parsedTopics = topicsByRepoId.get(r.id) ?? [];
    const deep = profileByRepoId.get(r.id.toLowerCase());

    const candidate: SimilarCandidate = {
      fullName: r.fullName,
      name: r.name,
      description: r.description,
      primaryLanguage: r.primaryLanguage,
      topics: parsedTopics,
      htmlUrl: r.htmlUrl,
      stars: r.stars,
      velocityScore: r.velocityScore,
      mergedPrs30d: r.mergedPrs30d,
      medianMergeHours: r.medianMergeHours,
      goodFirstIssueCount: r.goodFirstIssueCount,
      readmeExcerpt: deep?.readmeExcerpt ?? null,
      dependencies: deep?.dependencies ?? [],
      archTags: deep?.archTags ?? [],
      embedding: deep?.embedding ?? null,
      source: "mergetank",
    };

    const scored = scoreRepoSimilarity(seed, candidate);
    if (scored) {
      byKey.set(r.fullName.toLowerCase(), scored);
    }
  }

  // 2. Supplement with live GitHub Search using topics, README keywords, or parsed dependencies
  try {
    const since90d = new Date(Date.now() - 90 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const terms: string[] = [];
    const kw = Array.from(
      extractKeywords(
        `${seed.name} ${seed.description ?? ""} ${seed.readmeExcerpt.slice(0, 300)}`
      )
    ).slice(0, 3);
    const notableDeps = seed.dependencies
      .map((d) => d.slice(d.indexOf(":") + 1))
      .filter((d) => !d.startsWith("@types/") && d.length >= 3 && d.length <= 24)
      .slice(0, 2);

    if (seed.topics.length > 0) {
      terms.push(
        ...seed.topics
          .slice(0, 2)
          .map((t) => `topic:${t.toLowerCase().replace(/[^a-z0-9-]/g, "")}`)
      );
    } else if (notableDeps.length > 0) {
      terms.push(...notableDeps);
    } else if (kw.length > 0) {
      terms.push(...kw);
    }
    if (seed.primaryLanguage) {
      terms.push(`language:${JSON.stringify(seed.primaryLanguage)}`);
    }
    terms.push(`pushed:>=${since90d}`, "fork:false", "archived:false");

    const q = terms.join(" ");
    const ghRes = await fetch(
      `https://api.github.com/search/repositories?q=${encodeURIComponent(
        q
      )}&sort=updated&per_page=18`,
      {
        headers: {
          Authorization: `Bearer ${session.token}`,
          Accept: "application/vnd.github+json",
          "User-Agent": "MergeTank/0.1",
        },
        cache: "no-store",
      }
    );

    if (ghRes.ok) {
      const ghJson = (await ghRes.json()) as { items?: GitHubSearchItem[] };
      for (const item of ghJson.items ?? []) {
        const key = item.full_name.toLowerCase();
        if (byKey.has(key)) continue;
        if (item.fork) continue;
        const candidate: SimilarCandidate = {
          fullName: item.full_name,
          name: item.name,
          description: item.description,
          primaryLanguage: item.language,
          topics: Array.isArray(item.topics) ? item.topics : [],
          htmlUrl: item.html_url,
          stars: item.stargazers_count,
          velocityScore: null,
          mergedPrs30d: null,
          medianMergeHours: null,
          goodFirstIssueCount: null,
          source: "github",
        };
        const scored = scoreRepoSimilarity(seed, candidate);
        if (scored) {
          byKey.set(key, scored);
        }
      }
    }
  } catch (err) {
    console.error("[POST /api/similar/search] GitHub search fallback error", err);
  }

  const matches = Array.from(byKey.values())
    .sort((a, b) => {
      if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
      return (b.velocityScore ?? 0) - (a.velocityScore ?? 0);
    })
    .slice(0, 16);

  return NextResponse.json({
    seed: seed.fullName,
    deepSignalsUsed: {
      readmeChars: seed.readmeExcerpt.length,
      dependenciesFound: seed.dependencies.length,
      archTags: seed.archTags,
    },
    matches,
  });
}
