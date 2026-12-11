import { describe, it, expect } from "vitest";
import {
  isBotAuthor,
  isExternalAssociation,
  percentile,
  computeRepoMetrics,
  computeVelocityScore,
  computeVelocityBreakdown,
  formatMergeDuration,
  type RawPullRequest,
} from "../metrics";

describe("isBotAuthor", () => {
  it("detects GraphQL Bot typename and bot login patterns", () => {
    expect(isBotAuthor("anything", "Bot")).toBe(true);
    expect(isBotAuthor("dependabot[bot]", "User")).toBe(true);
    expect(isBotAuthor("renovate", "User")).toBe(true);
    expect(isBotAuthor("custom-ci-bot", "User")).toBe(true);
    expect(isBotAuthor(null, null)).toBe(true);
    expect(isBotAuthor("torvalds", "User")).toBe(false);
    expect(isBotAuthor("mira-dev", "User")).toBe(false);
  });
});

describe("isExternalAssociation", () => {
  it("distinguishes external contributors from core maintainers", () => {
    expect(isExternalAssociation("FIRST_TIME_CONTRIBUTOR")).toBe(true);
    expect(isExternalAssociation("CONTRIBUTOR")).toBe(true);
    expect(isExternalAssociation("NONE")).toBe(true);
    expect(isExternalAssociation("OWNER")).toBe(false);
    expect(isExternalAssociation("MEMBER")).toBe(false);
    expect(isExternalAssociation("COLLABORATOR")).toBe(false);
  });
});

describe("percentile", () => {
  it("computes P50 and P90 accurately", () => {
    expect(percentile([], 50)).toBeNull();
    expect(percentile([4.2], 50)).toBe(4.2);
    expect(percentile([1, 2, 3, 4, 5], 50)).toBe(3);
    expect(percentile([1, 2, 3, 4, 10], 90)).toBe(7.6);
  });
});

describe("computeRepoMetrics", () => {
  const now = new Date("2026-12-06T12:00:00Z");

  it("filters bots, computes external merge rate, turnaround, and score", () => {
    const prs: RawPullRequest[] = [
      {
        number: 1,
        title: "External fast fix",
        url: "https://github.com/org/repo/pull/1",
        state: "MERGED",
        createdAt: "2026-12-05T08:00:00Z",
        mergedAt: "2026-12-05T10:00:00Z", // 2h
        closedAt: "2026-12-05T10:00:00Z",
        authorLogin: "alice",
        authorType: "User",
        authorAssociation: "FIRST_TIME_CONTRIBUTOR",
      },
      {
        number: 2,
        title: "External second fix",
        url: "https://github.com/org/repo/pull/2",
        state: "MERGED",
        createdAt: "2026-12-04T06:00:00Z",
        mergedAt: "2026-12-04T12:00:00Z", // 6h
        closedAt: "2026-12-04T12:00:00Z",
        authorLogin: "bob",
        authorType: "User",
        authorAssociation: "CONTRIBUTOR",
      },
      {
        number: 3,
        title: "External rejected PR",
        url: "https://github.com/org/repo/pull/3",
        state: "CLOSED",
        createdAt: "2026-12-03T06:00:00Z",
        mergedAt: null,
        closedAt: "2026-12-03T12:00:00Z",
        authorLogin: "charlie",
        authorType: "User",
        authorAssociation: "NONE",
      },
      {
        number: 4,
        title: "Maintainer refactor",
        url: "https://github.com/org/repo/pull/4",
        state: "MERGED",
        createdAt: "2026-12-02T06:00:00Z",
        mergedAt: "2026-12-02T10:00:00Z", // 4h
        closedAt: "2026-12-02T10:00:00Z",
        authorLogin: "core-dev",
        authorType: "User",
        authorAssociation: "MEMBER",
      },
      {
        number: 5,
        title: "Bump lodash",
        url: "https://github.com/org/repo/pull/5",
        state: "MERGED",
        createdAt: "2026-12-01T06:00:00Z",
        mergedAt: "2026-12-01T06:05:00Z",
        closedAt: "2026-12-01T06:05:00Z",
        authorLogin: "dependabot[bot]",
        authorType: "Bot",
        authorAssociation: "NONE",
      },
    ];

    const res = computeRepoMetrics(prs, {
      now,
      goodFirstIssueCount: 5,
      helpWantedCount: 2,
      hasContributingGuide: true,
      isArchived: false,
    });

    expect(res.mergedPrs30d).toBe(3);
    expect(res.externalMergedPrs30d).toBe(2);
    expect(res.externalClosedPrs30d).toBe(1);
    expect(res.externalMergeRate).toBeCloseTo(0.667, 2);
    expect(res.medianMergeHours).toBe(4);
    expect(res.uniqueExternalContributors30d).toBe(2);
    expect(res.botPrRatio).toBeCloseTo(0.2, 2);
    expect(res.velocityScore).toBeGreaterThan(50);
    expect(res.velocityScore).toBeLessThanOrEqual(100);
    expect(res.dailyActivity).toHaveLength(30);
    expect(res.prSamples).toHaveLength(2);
  });

  it("returns 0 velocity score for archived repos and penalizes bot-heavy repos", () => {
    const archived = computeVelocityScore({
      mergedPrs30d: 50,
      externalMergedPrs30d: 30,
      externalClosedPrs30d: 2,
      medianMergeHours: 2,
      uniqueExternalContributors30d: 15,
      botPrRatio: 0.1,
      goodFirstIssueCount: 5,
      helpWantedCount: 5,
      hasContributingGuide: true,
      isArchived: true,
    });
    expect(archived).toBe(0);

    const healthy = computeVelocityScore({
      mergedPrs30d: 40,
      externalMergedPrs30d: 25,
      externalClosedPrs30d: 5,
      medianMergeHours: 4,
      uniqueExternalContributors30d: 12,
      botPrRatio: 0.1,
      goodFirstIssueCount: 5,
      helpWantedCount: 3,
      hasContributingGuide: true,
      isArchived: false,
    });
    const botHeavy = computeVelocityScore({
      mergedPrs30d: 40,
      externalMergedPrs30d: 25,
      externalClosedPrs30d: 5,
      medianMergeHours: 4,
      uniqueExternalContributors30d: 12,
      botPrRatio: 0.9,
      goodFirstIssueCount: 5,
      helpWantedCount: 3,
      hasContributingGuide: true,
      isArchived: false,
    });
    expect(botHeavy).toBeLessThan(healthy);
  });

  it("rewards recency and consistent merge cadence monotonically (ML v2)", () => {
    const base = {
      mergedPrs30d: 18,
      externalMergedPrs30d: 10,
      externalClosedPrs30d: 2,
      medianMergeHours: 8,
      uniqueExternalContributors30d: 6,
      botPrRatio: 0.05,
      goodFirstIssueCount: 3,
      helpWantedCount: 1,
      hasContributingGuide: true,
      isArchived: false,
    };

    const freshSteady = computeVelocityBreakdown({
      ...base,
      daysSinceLastMerge: 0.5,
      activeMergeDays30d: 12,
    });
    const staleBurst = computeVelocityBreakdown({
      ...base,
      daysSinceLastMerge: 22,
      activeMergeDays30d: 1,
    });

    expect(freshSteady.freshness.points).toBeGreaterThan(staleBurst.freshness.points);
    expect(freshSteady.cadenceConsistency.points).toBeGreaterThan(
      staleBurst.cadenceConsistency.points
    );
    expect(freshSteady.total).toBeGreaterThan(staleBurst.total);
  });
});

describe("formatMergeDuration", () => {
  it("formats minutes, hours, and days cleanly", () => {
    expect(formatMergeDuration(null)).toBe("—");
    expect(formatMergeDuration(0.5)).toBe("30m");
    expect(formatMergeDuration(4.5)).toBe("4.5h");
    expect(formatMergeDuration(72)).toBe("3d");
  });
});
