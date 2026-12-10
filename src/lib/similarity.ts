export interface RepoSeed {
  fullName: string;
  name: string;
  description: string | null;
  primaryLanguage: string | null;
  topics: string[];
}

export interface SimilarCandidate extends RepoSeed {
  htmlUrl: string;
  stars: number;
  velocityScore: number | null;
  mergedPrs30d: number | null;
  medianMergeHours: number | null;
  goodFirstIssueCount: number | null;
  source: "mergetank" | "github";
}

export interface SimilarMatch extends SimilarCandidate {
  matchScore: number;
  reasons: string[];
}

const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "for",
  "with",
  "from",
  "into",
  "that",
  "this",
  "your",
  "our",
  "its",
  "are",
  "was",
  "were",
  "using",
  "built",
  "based",
  "simple",
  "fast",
  "modern",
  "open",
  "source",
  "github",
  "repo",
  "repository",
  "project",
  "app",
  "application",
  "tool",
  "tools",
  "library",
  "framework",
  "code",
  "web",
  "dev",
  "my",
  "demo",
  "test",
  "example",
]);

export function extractKeywords(text: string): Set<string> {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9+#-]+/g, " ")
    .split(/\s+/)
    .flatMap((t) => t.split("-"))
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return new Set(tokens);
}

/**
 * Scores how closely `candidate` matches `seed` for developer collaboration.
 * Weights shared language, overlapping topics, shared domain keywords, and active MergeTank velocity.
 */
export function scoreRepoSimilarity(
  seed: RepoSeed,
  candidate: SimilarCandidate
): SimilarMatch | null {
  if (seed.fullName.toLowerCase() === candidate.fullName.toLowerCase()) {
    return null;
  }

  let score = 0;
  const reasons: string[] = [];

  const seedLang = seed.primaryLanguage?.trim().toLowerCase() ?? "";
  const candLang = candidate.primaryLanguage?.trim().toLowerCase() ?? "";
  if (seedLang && candLang && seedLang === candLang) {
    score += 30;
    reasons.push(`Same language: ${candidate.primaryLanguage}`);
  }

  const seedTopics = new Set(seed.topics.map((t) => t.toLowerCase().trim()).filter(Boolean));
  const candTopics = new Set(
    candidate.topics.map((t) => t.toLowerCase().trim()).filter(Boolean)
  );
  const sharedTopics: string[] = [];
  for (const t of seedTopics) {
    if (candTopics.has(t)) sharedTopics.push(t);
  }
  if (sharedTopics.length > 0) {
    const topicPts = Math.min(35, sharedTopics.length * 14);
    score += topicPts;
    reasons.push(`Shared topics: ${sharedTopics.slice(0, 3).join(", ")}`);
  }

  const seedKw = extractKeywords(
    `${seed.name} ${seed.description ?? ""} ${seed.topics.join(" ")}`
  );
  const candKw = extractKeywords(
    `${candidate.name} ${candidate.description ?? ""} ${candidate.topics.join(" ")}`
  );
  const sharedKw: string[] = [];
  for (const kw of seedKw) {
    if (candKw.has(kw) && !sharedTopics.includes(kw)) {
      sharedKw.push(kw);
    }
  }
  if (sharedKw.length > 0) {
    const kwPts = Math.min(25, sharedKw.length * 8);
    score += kwPts;
    reasons.push(`Shared concepts: ${sharedKw.slice(0, 3).join(", ")}`);
  }

  // Must have at least some meaningful overlap beyond language alone unless few topics/keywords exist
  if (score === 0) return null;
  if (sharedTopics.length === 0 && sharedKw.length === 0 && seedKw.size > 0) {
    // Pure language match still useful as a fallback, cap slightly lower
    score = Math.min(score, 28);
  }

  // Bonus for active MergeTank velocity (prioritizes repos that actually merge PRs!)
  if (candidate.velocityScore !== null && candidate.velocityScore > 0) {
    const velBonus = Math.round((candidate.velocityScore / 100) * 10);
    score += velBonus;
    if (candidate.velocityScore >= 70) {
      reasons.push(`Active merges (score ${candidate.velocityScore})`);
    }
  }

  return {
    ...candidate,
    matchScore: Math.min(99, Math.max(10, Math.round(score))),
    reasons,
  };
}
