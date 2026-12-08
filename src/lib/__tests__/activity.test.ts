import { describe, it, expect } from "vitest";
import { computeActivitySummary, type ActivityPrInput } from "../activity";

describe("computeActivitySummary", () => {
  it("computes streaks, 112-day heatmap, MergePulse attribution, and score", () => {
    const now = new Date("2026-12-08T12:00:00Z");
    const prs: ActivityPrInput[] = [
      {
        repoFullName: "astral-sh/ruff",
        prNumber: 101,
        title: "Fix lint rule",
        url: "https://github.com/astral-sh/ruff/pull/101",
        state: "MERGED",
        createdAt: "2026-12-08T08:00:00Z",
        mergedAt: "2026-12-08T09:00:00Z",
        viaMergePulse: true,
      },
      {
        repoFullName: "honojs/hono",
        prNumber: 102,
        title: "Add middleware test",
        url: "https://github.com/honojs/hono/pull/102",
        state: "MERGED",
        createdAt: "2026-12-07T08:00:00Z",
        mergedAt: "2026-12-07T10:00:00Z",
        viaMergePulse: false,
      },
      {
        repoFullName: "biomejs/biome",
        prNumber: 103,
        title: "Open draft PR",
        url: "https://github.com/biomejs/biome/pull/103",
        state: "OPEN",
        createdAt: "2026-12-06T08:00:00Z",
        mergedAt: null,
        viaMergePulse: true,
      },
    ];

    const summary = computeActivitySummary(prs, now);
    expect(summary.heatmap).toHaveLength(112);
    expect(summary.mergedPrs90d).toBe(2);
    expect(summary.openPrs90d).toBe(1);
    expect(summary.mergepulsePrs90d).toBe(2);
    expect(summary.currentStreakDays).toBe(3);
    expect(summary.longestStreakDays).toBe(3);
    // 2*10 + 2*5 + 1*2 + 3*3 = 20 + 10 + 2 + 9 = 41
    expect(summary.activityScore).toBe(41);
  });
});
