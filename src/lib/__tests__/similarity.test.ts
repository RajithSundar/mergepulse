import { describe, it, expect } from "vitest";
import { extractKeywords, scoreRepoSimilarity } from "../similarity";

describe("similar repository matching engine", () => {
  it("extracts meaningful domain keywords and filters stopwords", () => {
    const kw = extractKeywords(
      "A fast open-source MCP server for Postgres query routing"
    );
    expect(kw.has("mcp")).toBe(true);
    expect(kw.has("postgres")).toBe(true);
    expect(kw.has("routing")).toBe(true);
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
});
