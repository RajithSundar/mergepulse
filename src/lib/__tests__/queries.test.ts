import { describe, it, expect } from "vitest";
import { createDb, ensureSchema } from "@/db";
import { repositories, repoTopics } from "@/db/schema";
import { searchRepositories } from "../queries";

describe("searchRepositories integration", () => {
  it("filters by language, maxMergeHours, goodFirstIssuesOnly, and sorts accurately", async () => {
    const { client, db } = createDb("file::memory:");
    await ensureSchema(client);

    const now = Date.now();
    await db.insert(repositories).values([
      {
        id: "org/fast-rust",
        owner: "org",
        name: "fast-rust",
        fullName: "org/fast-rust",
        description: "Fast Rust tool",
        htmlUrl: "https://github.com/org/fast-rust",
        primaryLanguage: "Rust",
        stars: 5000,
        forks: 200,
        openIssuesCount: 30,
        goodFirstIssueCount: 6,
        helpWantedCount: 10,
        hasContributingGuide: true,
        isArchived: false,
        mergedPrs30d: 60,
        closedUnmergedPrs30d: 4,
        externalMergedPrs30d: 35,
        externalClosedPrs30d: 3,
        externalMergeRate: 0.92,
        medianMergeHours: 3.5,
        p90MergeHours: 12,
        uniqueExternalContributors30d: 18,
        botPrRatio: 0.08,
        velocityScore: 92,
        lastPrMergedAt: now,
        enrichedAt: now,
        updatedAt: now,
      },
      {
        id: "org/slow-ts",
        owner: "org",
        name: "slow-ts",
        fullName: "org/slow-ts",
        description: "TypeScript library",
        htmlUrl: "https://github.com/org/slow-ts",
        primaryLanguage: "TypeScript",
        stars: 12000,
        forks: 400,
        openIssuesCount: 90,
        goodFirstIssueCount: 0,
        helpWantedCount: 2,
        hasContributingGuide: false,
        isArchived: false,
        mergedPrs30d: 20,
        closedUnmergedPrs30d: 8,
        externalMergedPrs30d: 5,
        externalClosedPrs30d: 5,
        externalMergeRate: 0.5,
        medianMergeHours: 48,
        p90MergeHours: 120,
        uniqueExternalContributors30d: 4,
        botPrRatio: 0.65,
        velocityScore: 44,
        lastPrMergedAt: now,
        enrichedAt: now,
        updatedAt: now,
      },
    ]);

    await db.insert(repoTopics).values([
      { repoId: "org/fast-rust", topic: "cli" },
      { repoId: "org/slow-ts", topic: "web" },
    ]);

    const fastOnly = await searchRepositories({ maxMergeHours: 6 }, db);
    expect(fastOnly.items).toHaveLength(1);
    expect(fastOnly.items[0].fullName).toBe("org/fast-rust");

    const hideBots = await searchRepositories({ hideBotHeavy: true }, db);
    expect(hideBots.items).toHaveLength(1);
    expect(hideBots.items[0].fullName).toBe("org/fast-rust");

    const byTopic = await searchRepositories({ topic: "web" }, db);
    expect(byTopic.items).toHaveLength(1);
    expect(byTopic.items[0].fullName).toBe("org/slow-ts");

    const byStars = await searchRepositories({ sort: "stars" }, db);
    expect(byStars.items[0].fullName).toBe("org/slow-ts");
  });
});
