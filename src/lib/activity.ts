export interface ActivityPrInput {
  repoFullName: string;
  prNumber: number;
  title: string;
  url: string;
  state: "MERGED" | "OPEN" | "CLOSED";
  createdAt: string;
  mergedAt: string | null;
  viaMergePulse: boolean;
}

export interface HeatmapDay {
  date: string; // YYYY-MM-DD
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ComputedActivitySummary {
  mergedPrs90d: number;
  openPrs90d: number;
  mergepulsePrs90d: number;
  currentStreakDays: number;
  longestStreakDays: number;
  activityScore: number;
  heatmap: HeatmapDay[];
}

export function activityLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count === 2) return 2;
  if (count <= 4) return 3;
  return 4;
}

/**
 * Computes 112-day (16-week) contribution heatmap, streaks, and composite activity score.
 */
export function computeActivitySummary(
  prs: ActivityPrInput[],
  now = new Date()
): ComputedActivitySummary {
  const totalDays = 112; // 16 weeks * 7 days
  const cutoffMs = now.getTime() - 90 * 86_400_000;
  const countsByDate = new Map<string, number>();

  // Initialize continuous 112-day grid ending today (UTC)
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const dates: string[] = [];
  for (let i = totalDays - 1; i >= 0; i--) {
    const d = new Date(todayUtc.getTime() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    dates.push(key);
    countsByDate.set(key, 0);
  }

  let mergedPrs90d = 0;
  let openPrs90d = 0;
  let mergepulsePrs90d = 0;

  for (const pr of prs) {
    const eventStr = pr.mergedAt ?? pr.createdAt;
    const ms = Date.parse(eventStr);
    if (Number.isNaN(ms)) continue;

    const dateKey = new Date(ms).toISOString().slice(0, 10);
    if (countsByDate.has(dateKey) && pr.state !== "CLOSED") {
      countsByDate.set(dateKey, (countsByDate.get(dateKey) ?? 0) + 1);
    }

    if (ms < cutoffMs) continue;
    if (pr.state === "MERGED") {
      mergedPrs90d += 1;
      if (pr.viaMergePulse) mergepulsePrs90d += 1;
    } else if (pr.state === "OPEN") {
      openPrs90d += 1;
      if (pr.viaMergePulse) mergepulsePrs90d += 1;
    }
  }

  // Compute longest & current streaks across active dates
  let longestStreakDays = 0;
  let running = 0;
  for (const key of dates) {
    if ((countsByDate.get(key) ?? 0) > 0) {
      running += 1;
      if (running > longestStreakDays) longestStreakDays = running;
    } else {
      running = 0;
    }
  }

  // Current streak counts backwards from today (or yesterday if nothing yet today)
  let currentStreakDays = 0;
  let idx = dates.length - 1;
  if ((countsByDate.get(dates[idx]) ?? 0) === 0) {
    idx -= 1;
  }
  while (idx >= 0 && (countsByDate.get(dates[idx]) ?? 0) > 0) {
    currentStreakDays += 1;
    idx -= 1;
  }

  const activityScore =
    mergedPrs90d * 10 +
    mergepulsePrs90d * 5 +
    openPrs90d * 2 +
    currentStreakDays * 3;

  const heatmap: HeatmapDay[] = dates.map((date) => {
    const count = countsByDate.get(date) ?? 0;
    return { date, count, level: activityLevel(count) };
  });

  return {
    mergedPrs90d,
    openPrs90d,
    mergepulsePrs90d,
    currentStreakDays,
    longestStreakDays,
    activityScore,
    heatmap,
  };
}
