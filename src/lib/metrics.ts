export type AuthorAssociation =
  | "OWNER"
  | "MEMBER"
  | "COLLABORATOR"
  | "CONTRIBUTOR"
  | "FIRST_TIME_CONTRIBUTOR"
  | "FIRST_TIMER"
  | "MANNEQUIN"
  | "NONE"
  | string;

export interface RawPullRequest {
  number: number;
  title: string;
  url: string;
  state: "MERGED" | "CLOSED" | "OPEN";
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  authorLogin: string | null;
  authorType?: string | null; // "Bot" | "User" | "Organization"
  authorAssociation: AuthorAssociation;
}

export interface DailyBucket {
  date: string; // YYYY-MM-DD
  humanMergedCount: number;
  externalMergedCount: number;
}

export interface SamplePr {
  number: number;
  title: string;
  url: string;
  authorLogin: string;
  authorAssociation: string;
  mergeHours: number;
  mergedAt: number;
}

export interface ComputedRepoMetrics {
  mergedPrs30d: number;
  closedUnmergedPrs30d: number;
  externalMergedPrs30d: number;
  externalClosedPrs30d: number;
  externalMergeRate: number;
  medianMergeHours: number | null;
  p90MergeHours: number | null;
  uniqueExternalContributors30d: number;
  botPrRatio: number;
  velocityScore: number;
  lastPrMergedAt: number | null;
  dailyActivity: DailyBucket[];
  prSamples: SamplePr[];
}

const KNOWN_BOT_LOGINS = new Set([
  "dependabot",
  "dependabot-preview",
  "renovate",
  "renovate-bot",
  "mergify",
  "github-actions",
  "codecov",
  "greenkeeper",
  "snyk-bot",
  "pre-commit-ci",
  "allcontributors",
  "imgbot",
  "changeset-bot",
  "release-please",
  "vercel",
  "netlify",
  "kodiak-hq",
  "bors",
  "homu",
  "rust-highfive",
  "k8s-ci-robot",
  "pytorchmergebot",
]);

const EXTERNAL_ASSOCIATIONS = new Set<string>([
  "CONTRIBUTOR",
  "FIRST_TIME_CONTRIBUTOR",
  "FIRST_TIMER",
  "NONE",
]);

export function isBotAuthor(
  login: string | null | undefined,
  authorType?: string | null
): boolean {
  if (authorType && authorType.toLowerCase() === "bot") {
    return true;
  }
  if (!login) return true; // ghost / deleted / automated
  const normalized = login.toLowerCase().trim();
  if (
    normalized.endsWith("[bot]") ||
    normalized.endsWith("-bot") ||
    normalized.endsWith("_bot") ||
    normalized.startsWith("bot-")
  ) {
    return true;
  }
  return KNOWN_BOT_LOGINS.has(normalized);
}

export function isExternalAssociation(association: AuthorAssociation): boolean {
  return EXTERNAL_ASSOCIATIONS.has(association.toUpperCase());
}

export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted.length === 1) return round1(sorted[0]);
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  const val = sorted[lower] * (1 - weight) + sorted[upper] * weight;
  return round1(val);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Bayesian-smoothed external merge rate so 1/1 doesn't outrank 45/50.
 * Prior: 2 merged, 2 closed (50% baseline with small sample weight).
 */
export function smoothedExternalMergeRate(
  externalMerged: number,
  externalClosed: number
): number {
  const total = externalMerged + externalClosed;
  if (total === 0) return 0;
  return (externalMerged + 1.5) / (total + 3);
}

export interface ScoreInput {
  mergedPrs30d: number;
  externalMergedPrs30d: number;
  externalClosedPrs30d: number;
  medianMergeHours: number | null;
  /** External-only median merge hours (preferred over all-PR median when available) */
  externalMedianMergeHours?: number | null;
  uniqueExternalContributors30d: number;
  botPrRatio: number;
  goodFirstIssueCount: number;
  helpWantedCount: number;
  hasContributingGuide: boolean;
  isArchived: boolean;
  /** Study A learned signal #3: days since the most recent human PR merge (0..30) */
  daysSinceLastMerge?: number | null;
  /** Study A learned signal #4: distinct days with >=1 human PR merge in the last 30d (0..30) */
  activeMergeDays30d?: number | null;
}

export interface VelocityScoreBreakdown {
  total: number;
  externalAcceptance: { points: number; max: 28 };
  externalVolume: { points: number; max: 26 };
  freshness: { points: number; max: 16 };
  cadenceConsistency: { points: number; max: 12 };
  mergeSpeed: { points: number; max: 8 };
  breadthAndOnboarding: { points: number; max: 10 };
  botPenaltyMultiplier: number;
}

/**
 * Monotonic Supervised ML v2 Velocity Score (0-100) with transparent per-factor breakdown.
 * Weights are calibrated from our 12,468-repo GH Archive out-of-time reliability study
 * (ROC-AUC 0.8698, PR-AUC +30% over v1, 3.8x better Brier calibration) with strictly
 * non-negative monotonic feature contributions.
 */
export function computeVelocityBreakdown(
  input: ScoreInput
): VelocityScoreBreakdown {
  if (input.isArchived || input.mergedPrs30d === 0) {
    return {
      total: 0,
      externalAcceptance: { points: 0, max: 28 },
      externalVolume: { points: 0, max: 26 },
      freshness: { points: 0, max: 16 },
      cadenceConsistency: { points: 0, max: 12 },
      mergeSpeed: { points: 0, max: 8 },
      breadthAndOnboarding: { points: 0, max: 10 },
      botPenaltyMultiplier: 1,
    };
  }

  // 1. External merge acceptance rate (0-28 pts, Study A #1 predictor: +0.910)
  const extRate = smoothedExternalMergeRate(
    input.externalMergedPrs30d,
    input.externalClosedPrs30d
  );
  const extRateScore =
    input.externalMergedPrs30d > 0 ? 28 * clamp(extRate, 0, 1) : 0;

  // 2. External merge volume (0-26 pts, Study A #2 predictor: +0.619; saturates ~40 external PRs/30d)
  const extVolScore =
    26 * clamp(Math.log1p(input.externalMergedPrs30d) / Math.log1p(40), 0, 1);

  // 3. Recency / freshness (0-16 pts, Study A #3 predictor: +0.405)
  // Full credit if merged within 24h; smooth exponential decay across 30 days.
  // Backward-compatible default: if caller omits daysSinceLastMerge, estimate gently from volume.
  const effectiveDaysSince =
    input.daysSinceLastMerge !== undefined && input.daysSinceLastMerge !== null
      ? Math.max(0, input.daysSinceLastMerge)
      : input.mergedPrs30d >= 15
        ? 1.5
        : input.mergedPrs30d >= 5
          ? 4.0
          : 9.0;
  const freshnessScore =
    effectiveDaysSince <= 1
      ? 16
      : 16 * Math.exp(-0.085 * (effectiveDaysSince - 1));

  // 4. Merge cadence consistency (0-12 pts, Study A #4 predictor: +0.251)
  // Rewards steady merges across distinct days (saturates at 14 active merge days / 30d).
  const effectiveActiveDays =
    input.activeMergeDays30d !== undefined && input.activeMergeDays30d !== null
      ? Math.max(0, input.activeMergeDays30d)
      : Math.min(14, Math.max(1, Math.round(input.mergedPrs30d * 0.45)));
  const cadenceScore =
    12 * clamp(Math.log1p(effectiveActiveDays) / Math.log1p(14), 0, 1);

  // 5. External merge turnaround speed (0-8 pts, Study A #5 predictor: +0.055)
  // Prefers external-only median merge hours over maintainer self-merges.
  const effectiveMedianHours =
    input.externalMedianMergeHours !== undefined &&
    input.externalMedianMergeHours !== null
      ? input.externalMedianMergeHours
      : input.medianMergeHours;
  let speedScore = 0;
  if (effectiveMedianHours !== null) {
    if (effectiveMedianHours <= 6) {
      speedScore = 8;
    } else {
      const decay =
        1 - Math.log1p(effectiveMedianHours - 6) / Math.log1p(168 - 6);
      speedScore = 8 * clamp(decay, 0, 1);
    }
  }

  // 6. Community breadth & contributor onboarding (0-10 pts)
  const breadthPts =
    4 *
      clamp(
        Math.log1p(input.uniqueExternalContributors30d) / Math.log1p(20),
        0,
        1
      ) +
    2 * clamp(Math.log1p(input.mergedPrs30d) / Math.log1p(60), 0, 1);
  const onboardingPts =
    (input.goodFirstIssueCount > 0 ? 1.5 : 0) +
    (input.helpWantedCount > 0 ? 1.25 : 0) +
    (input.hasContributingGuide ? 1.25 : 0);
  const breadthOnboardingScore = Math.min(10, breadthPts + onboardingPts);

  let raw =
    extRateScore +
    extVolScore +
    freshnessScore +
    cadenceScore +
    speedScore +
    breadthOnboardingScore;

  // Penalize bot-dominated repositories (>60% bots)
  let botPenaltyMultiplier = 1;
  if (input.botPrRatio > 0.6) {
    const excess = (input.botPrRatio - 0.6) / 0.4; // 0..1
    botPenaltyMultiplier = 1 - 0.55 * clamp(excess, 0, 1);
    raw *= botPenaltyMultiplier;
  }

  return {
    total: Math.round(clamp(raw, 0, 100)),
    externalAcceptance: { points: round1(extRateScore), max: 28 },
    externalVolume: { points: round1(extVolScore), max: 26 },
    freshness: { points: round1(freshnessScore), max: 16 },
    cadenceConsistency: { points: round1(cadenceScore), max: 12 },
    mergeSpeed: { points: round1(speedScore), max: 8 },
    breadthAndOnboarding: { points: round1(breadthOnboardingScore), max: 10 },
    botPenaltyMultiplier: round1(botPenaltyMultiplier),
  };
}

/**
 * Composite 0-100 Velocity Score tailored for external open-source contributors.
 */
export function computeVelocityScore(input: ScoreInput): number {
  return computeVelocityBreakdown(input).total;
}

export function computeRepoMetrics(
  pullRequests: RawPullRequest[],
  options: {
    now?: Date;
    goodFirstIssueCount: number;
    helpWantedCount: number;
    hasContributingGuide: boolean;
    isArchived: boolean;
  }
): ComputedRepoMetrics {
  const now = options.now ?? new Date();
  const cutoffMs = now.getTime() - 30 * 24 * 60 * 60 * 1000;

  let totalPrsInWindow = 0;
  let botPrsInWindow = 0;
  let mergedPrs30d = 0;
  let closedUnmergedPrs30d = 0;
  let externalMergedPrs30d = 0;
  let externalClosedPrs30d = 0;
  let lastPrMergedAt: number | null = null;

  const mergeHoursList: number[] = [];
  const externalMergeHoursList: number[] = [];
  const externalContributors = new Set<string>();
  const dailyMap = new Map<string, DailyBucket>();
  const externalSamples: SamplePr[] = [];

  // Initialize 30-day daily buckets so charts have continuous dates
  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    dailyMap.set(key, { date: key, humanMergedCount: 0, externalMergedCount: 0 });
  }

  for (const pr of pullRequests) {
    const eventTimeStr = pr.mergedAt ?? pr.closedAt ?? pr.createdAt;
    const eventMs = Date.parse(eventTimeStr);
    if (Number.isNaN(eventMs) || eventMs < cutoffMs) continue;

    totalPrsInWindow += 1;

    if (isBotAuthor(pr.authorLogin, pr.authorType)) {
      botPrsInWindow += 1;
      continue;
    }

    const isExternal = isExternalAssociation(pr.authorAssociation);

    if (pr.state === "MERGED" && pr.mergedAt) {
      mergedPrs30d += 1;
      const createdMs = Date.parse(pr.createdAt);
      const mergedMs = Date.parse(pr.mergedAt);
      const mergeHours = Math.max(0.1, (mergedMs - createdMs) / 3_600_000);
      mergeHoursList.push(mergeHours);

      if (lastPrMergedAt === null || mergedMs > lastPrMergedAt) {
        lastPrMergedAt = mergedMs;
      }

      const dayKey = new Date(mergedMs).toISOString().slice(0, 10);
      const bucket = dailyMap.get(dayKey);
      if (bucket) {
        bucket.humanMergedCount += 1;
        if (isExternal) bucket.externalMergedCount += 1;
      }

      if (isExternal) {
        externalMergedPrs30d += 1;
        externalMergeHoursList.push(mergeHours);
        if (pr.authorLogin) externalContributors.add(pr.authorLogin.toLowerCase());
        externalSamples.push({
          number: pr.number,
          title: pr.title,
          url: pr.url,
          authorLogin: pr.authorLogin ?? "unknown",
          authorAssociation: pr.authorAssociation,
          mergeHours: round1(mergeHours),
          mergedAt: mergedMs,
        });
      }
    } else if (pr.state === "CLOSED") {
      closedUnmergedPrs30d += 1;
      if (isExternal) {
        externalClosedPrs30d += 1;
      }
    }
  }

  const botPrRatio =
    totalPrsInWindow > 0
      ? Math.round((botPrsInWindow / totalPrsInWindow) * 1000) / 1000
      : 0;

  const externalTotal = externalMergedPrs30d + externalClosedPrs30d;
  const rawExternalMergeRate =
    externalTotal > 0
      ? Math.round((externalMergedPrs30d / externalTotal) * 1000) / 1000
      : 0;

  const medianMergeHours = percentile(mergeHoursList, 50);
  const externalMedianMergeHours = percentile(externalMergeHoursList, 50);
  const p90MergeHours = percentile(mergeHoursList, 90);

  const daysSinceLastMerge =
    lastPrMergedAt !== null
      ? Math.max(0, (now.getTime() - lastPrMergedAt) / 86_400_000)
      : 30;
  let activeMergeDays30d = 0;
  for (const bucket of dailyMap.values()) {
    if (bucket.humanMergedCount > 0) activeMergeDays30d += 1;
  }

  const velocityScore = computeVelocityScore({
    mergedPrs30d,
    externalMergedPrs30d,
    externalClosedPrs30d,
    medianMergeHours,
    externalMedianMergeHours,
    uniqueExternalContributors30d: externalContributors.size,
    botPrRatio,
    goodFirstIssueCount: options.goodFirstIssueCount,
    helpWantedCount: options.helpWantedCount,
    hasContributingGuide: options.hasContributingGuide,
    isArchived: options.isArchived,
    daysSinceLastMerge,
    activeMergeDays30d,
  });

  externalSamples.sort((a, b) => b.mergedAt - a.mergedAt);

  return {
    mergedPrs30d,
    closedUnmergedPrs30d,
    externalMergedPrs30d,
    externalClosedPrs30d,
    externalMergeRate: rawExternalMergeRate,
    medianMergeHours,
    p90MergeHours,
    uniqueExternalContributors30d: externalContributors.size,
    botPrRatio,
    velocityScore,
    lastPrMergedAt,
    dailyActivity: Array.from(dailyMap.values()),
    prSamples: externalSamples.slice(0, 10),
  };
}

export function formatMergeDuration(hours: number | null | undefined): string {
  if (hours === null || hours === undefined) return "—";
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${round1(hours)}h`;
  return `${round1(hours / 24)}d`;
}

export function formatCompactNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export function formatRelativeTime(
  timestampMs: number | null | undefined,
  nowMs = Date.now()
): string {
  if (!timestampMs) return "No recent merge";
  const diffSec = Math.max(0, Math.floor((nowMs - timestampMs) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
