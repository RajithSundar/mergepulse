import { describe, it, expect } from "vitest";
import { scoreRepoForUser, type UserInterestProfile } from "../personalization";
import type { RepoListItem } from "../queries";

function makeRepo(overrides: Partial<RepoListItem>): RepoListItem {
  return {
    id: "org/repo",
    owner: "org",
    name: "repo",
    fullName: "org/repo",
    description: "Test repo",
    htmlUrl: "https://github.com/org/repo",
    primaryLanguage: "TypeScript",
    license: "MIT",
    stars: 500,
    forks: 40,
    goodFirstIssueCount: 3,
    helpWantedCount: 2,
    hasContributingGuide: true,
    mergedPrs30d: 25,
    externalMergedPrs30d: 14,
    externalMergeRate: 0.875,
    medianMergeHours: 5,
    p90MergeHours: 18,
    uniqueExternalContributors30d: 8,
    botPrRatio: 0.05,
    velocityScore: 85,
    lastPrMergedAt: Date.now() - 3600_000,
    topics: [],
    sparkline: [],
    ...overrides,
  };
}

describe("personalized tank scoring (scoreRepoForUser)", () => {
  const profile: UserInterestProfile = {
    login: "rajithsundar",
    languages: { typescript: 0.7, python: 0.3 },
    topics: ["nextjs", "mcp", "ai"],
    dependencies: ["npm:next", "npm:drizzle-orm", "npm:tailwindcss"],
    archTags: ["ecosystem:node", "arch:frontend-web", "arch:backend-api"],
    keywords: ["github", "agent", "analytics"],
    reposAnalyzed: 12,
    updatedAt: Date.now(),
  };

  it("ranks active repos matching the user's learned stack & language higher than unrelated repos", () => {
    const matched = scoreRepoForUser(
      makeRepo({
        fullName: "acme/next-agent-hub",
        name: "next-agent-hub",
        primaryLanguage: "TypeScript",
        topics: ["nextjs", "mcp"],
        velocityScore: 82,
      }),
      profile,
      {
        readmeExcerpt: "Fullstack Next.js agent analytics dashboard built with drizzle-orm",
        dependencies: ["npm:next", "npm:drizzle-orm", "npm:tailwindcss"],
        archTags: ["ecosystem:node", "arch:frontend-web", "arch:backend-api"],
      }
    );

    const unrelated = scoreRepoForUser(
      makeRepo({
        fullName: "other/fortran-solver",
        name: "fortran-solver",
        primaryLanguage: "Fortran",
        topics: ["physics"],
        velocityScore: 88,
      }),
      profile,
      {
        readmeExcerpt: "Finite element solver written in Fortran 90",
        dependencies: [],
        archTags: [],
      }
    );

    expect(matched.personalFit).toBeGreaterThan(unrelated.personalFit + 25);
    expect(matched.totalScore).toBeGreaterThan(unrelated.totalScore);
    expect(matched.reason).toContain("TypeScript");
  });
});
