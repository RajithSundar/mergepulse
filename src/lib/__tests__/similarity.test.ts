import { describe, it, expect } from "vitest";
import { extractKeywords, scoreRepoSimilarity } from "../similarity";

describe("similar repository matching engine", () => {
  it("extracts meaningful domain keywords, handles Object.prototype words safely, and filters stopwords", () => {
    const kw = extractKeywords(
      "A fast open-source MCP server for Postgres query routing constructor toString valueOf __proto__"
    );
    expect(kw.has("mcp")).toBe(true);
    expect(kw.has("postgres")).toBe(true);
    expect(kw.has("routing")).toBe(true);
    expect(kw.has("constructor")).toBe(true);
    expect(kw.has("open")).toBe(false);
    expect(kw.has("fast")).toBe(false);
  });

  it("ranks repos with shared language, topics, and concepts higher and excludes self", () => {
    const seed = {
      fullName: "RajithSundar/tetherlm",
      name: "tetherlm",
      description: "MCP server for local LLM agent orchestration",
      primaryLanguage: "TypeScript",
      topics: ["mcp", "llm", "agents"],
    };

    const selfMatch = scoreRepoSimilarity(seed, {
      ...seed,
      htmlUrl: "https://github.com/RajithSundar/tetherlm",
      stars: 10,
      velocityScore: 80,
      mergedPrs30d: 10,
      medianMergeHours: 5,
      goodFirstIssueCount: 2,
      source: "mergetank",
    });
    expect(selfMatch).toBeNull();

    const strong = scoreRepoSimilarity(seed, {
      fullName: "modelcontextprotocol/servers",
      name: "servers",
      description: "Reference MCP server implementations for LLM agents",
      primaryLanguage: "TypeScript",
      topics: ["mcp", "llm", "typescript"],
      htmlUrl: "https://github.com/modelcontextprotocol/servers",
      stars: 12000,
      velocityScore: 92,
      mergedPrs30d: 84,
      medianMergeHours: 4.5,
      goodFirstIssueCount: 15,
      source: "mergetank",
    });

    const weak = scoreRepoSimilarity(seed, {
      fullName: "someone/css-buttons",
      name: "css-buttons",
      description: "Animated button styles",
      primaryLanguage: "TypeScript",
      topics: ["css", "ui"],
      htmlUrl: "https://github.com/someone/css-buttons",
      stars: 50,
      velocityScore: null,
      mergedPrs30d: null,
      medianMergeHours: null,
      goodFirstIssueCount: null,
      source: "github",
    });

    expect(strong).not.toBeNull();
    expect(weak).not.toBeNull();
    expect(strong!.matchScore).toBeGreaterThan(weak!.matchScore);
    expect(strong!.reasons.some((r) => r.includes("Same language"))).toBe(true);
    expect(strong!.reasons.some((r) => r.includes("Shared topics"))).toBe(true);
  });

  it("matches repos deeply via real dependency stacks and semantic embeddings even with zero topics", () => {
    const seed = {
      fullName: "student/campus-notes",
      name: "campus-notes",
      description: "Collaborative study notes app",
      primaryLanguage: "TypeScript",
      topics: [],
      stars: 12,
      dependencies: ["npm:next", "npm:drizzle-orm", "npm:tailwindcss", "npm:zod"],
      archTags: ["ecosystem:node", "arch:frontend-web", "arch:backend-api"],
      embedding: [0.9, 0.3, 0.2, 0.1],
    };

    const deepMatch = scoreRepoSimilarity(seed, {
      fullName: "indie/study-hub",
      name: "study-hub",
      description: "Real-time lecture wiki",
      primaryLanguage: "TypeScript",
      topics: [],
      htmlUrl: "https://github.com/indie/study-hub",
      stars: 45,
      velocityScore: 78,
      mergedPrs30d: 14,
      medianMergeHours: 6,
      goodFirstIssueCount: 4,
      dependencies: ["npm:next", "npm:drizzle-orm", "npm:tailwindcss"],
      archTags: ["ecosystem:node", "arch:frontend-web", "arch:backend-api"],
      embedding: [0.88, 0.35, 0.22, 0.08],
      source: "mergetank",
    });

    const unrelated = scoreRepoSimilarity(seed, {
      fullName: "corp/webpack-legacy",
      name: "webpack-legacy",
      description: "Old bundler plugin",
      primaryLanguage: "TypeScript",
      topics: [],
      htmlUrl: "https://github.com/corp/webpack-legacy",
      stars: 15000,
      velocityScore: 50,
      mergedPrs30d: 3,
      medianMergeHours: 48,
      goodFirstIssueCount: 0,
      dependencies: ["npm:webpack", "npm:typescript"],
      archTags: ["ecosystem:node"],
      embedding: [0.1, 0.1, 0.9, 0.4],
      source: "mergetank",
    });

    expect(deepMatch).not.toBeNull();
    expect(unrelated).not.toBeNull();
    expect(deepMatch!.matchScore).toBeGreaterThan(unrelated!.matchScore + 30);
    expect(deepMatch!.reasons.some((r) => r.includes("Shared stack"))).toBe(true);
    expect(deepMatch!.reasons.some((r) => r.includes("Deep README match"))).toBe(
      true
    );
  });
});
