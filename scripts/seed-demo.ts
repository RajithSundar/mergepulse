import "dotenv/config";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb, ensureSchema } from "../src/db";
import {
  repositories,
  repoTopics,
  repoDailyActivity,
  repoPrSamples,
  syncRuns,
} from "../src/db/schema";
import { computeRepoMetrics, type RawPullRequest } from "../src/lib/metrics";

interface SeedSpec {
  owner: string;
  name: string;
  description: string;
  language: string;
  license: string;
  stars: number;
  forks: number;
  openIssues: number;
  goodFirstIssues: number;
  helpWanted: number;
  hasContributing: boolean;
  topics: string[];
  humanMerged: number;
  externalShare: number;
  externalRejects: number;
  botCount: number;
  baseMergeHours: number;
  sampleTitles: string[];
}

const SEEDS: SeedSpec[] = [
  {
    owner: "astral-sh",
    name: "ruff",
    description: "An extremely fast Python linter and code formatter, written in Rust.",
    language: "Rust",
    license: "MIT",
    stars: 39200,
    forks: 1420,
    openIssues: 1210,
    goodFirstIssues: 18,
    helpWanted: 42,
    hasContributing: true,
    topics: ["python", "rust", "linter", "formatter", "developer-tools"],
    humanMerged: 112,
    externalShare: 0.48,
    externalRejects: 5,
    botCount: 6,
    baseMergeHours: 3.2,
    sampleTitles: [
      "Add autofix for UP038 union isinstance checks",
      "Fix false positive in F821 for deferred annotations",
      "Support PEP 758 except syntax in parser",
      "Preserve trailing comma in nested match patterns",
      "Add rule RUF049 for dataclass field defaults",
    ],
  },
  {
    owner: "honojs",
    name: "hono",
    description: "Web framework built on Web Standards for Cloudflare Workers, Deno, Bun, and Node.js.",
    language: "TypeScript",
    license: "MIT",
    stars: 24800,
    forks: 780,
    openIssues: 145,
    goodFirstIssues: 12,
    helpWanted: 21,
    hasContributing: true,
    topics: ["typescript", "web-framework", "edge", "cloudflare-workers", "http"],
    humanMerged: 74,
    externalShare: 0.68,
    externalRejects: 6,
    botCount: 4,
    baseMergeHours: 4.5,
    sampleTitles: [
      "feat(cors): allow async origin resolver function",
      "fix(validator): preserve typed query array inference",
      "feat(jsx): add nonce support for streamed scripts",
      "fix(cookie): handle quoted values in parseSignedCookie",
      "docs(middleware): clarify timeout error status override",
    ],
  },
  {
    owner: "biomejs",
    name: "biome",
    description: "Toolchain for web projects: fast formatter, linter, and analyzer for JS, TS, JSX, CSS, and JSON.",
    language: "Rust",
    license: "MIT",
    stars: 19600,
    forks: 620,
    openIssues: 540,
    goodFirstIssues: 29,
    helpWanted: 64,
    hasContributing: true,
    topics: ["rust", "linter", "formatter", "typescript", "css"],
    humanMerged: 96,
    externalShare: 0.56,
    externalRejects: 8,
    botCount: 7,
    baseMergeHours: 5.8,
    sampleTitles: [
      "feat(lint): implement noUnreachableSuper rule",
      "fix(css): preserve custom property casing in @layer",
      "feat(cli): add --staged flag for check command",
      "fix(format): avoid breaking single-arg arrow in JSX",
      "refactor(analyze): expose diagnostic span helper",
    ],
  },
  {
    owner: "shadcn-ui",
    name: "ui",
    description: "Accessible and customizable components you can copy and paste into your apps.",
    language: "TypeScript",
    license: "MIT",
    stars: 86400,
    forks: 5800,
    openIssues: 420,
    goodFirstIssues: 14,
    helpWanted: 27,
    hasContributing: true,
    topics: ["react", "tailwindcss", "ui", "components", "accessibility"],
    humanMerged: 68,
    externalShare: 0.62,
    externalRejects: 11,
    botCount: 5,
    baseMergeHours: 8.4,
    sampleTitles: [
      "fix(cli): resolve workspace alias in monorepo init",
      "fix(select): restore keyboard typeahead in portal",
      "feat(registry): support custom CSS variable prefixes",
      "fix(calendar): respect locale weekStartsOn option",
      "docs(drawer): update responsive dialog example",
    ],
  },
  {
    owner: "drizzle-team",
    name: "drizzle-orm",
    description: "Headless TypeScript ORM with SQL-like query builder for PostgreSQL, MySQL, and SQLite.",
    language: "TypeScript",
    license: "Apache-2.0",
    stars: 28900,
    forks: 910,
    openIssues: 610,
    goodFirstIssues: 9,
    helpWanted: 19,
    hasContributing: true,
    topics: ["typescript", "orm", "sql", "postgresql", "sqlite"],
    humanMerged: 64,
    externalShare: 0.52,
    externalRejects: 7,
    botCount: 4,
    baseMergeHours: 11.2,
    sampleTitles: [
      "fix(sqlite): handle bigint serialization in libsql batch",
      "feat(pg): support partial unique index where clause",
      "fix(kit): avoid duplicate enum migration on introspect",
      "fix(mysql): escape reserved column names in onDuplicateKeyUpdate",
      "test(pg): add vector cosine distance operator specs",
    ],
  },
  {
    owner: "cli",
    name: "cli",
    description: "GitHub's official command line tool for pull requests, issues, releases, and workflows.",
    language: "Go",
    license: "MIT",
    stars: 41200,
    forks: 6800,
    openIssues: 890,
    goodFirstIssues: 11,
    helpWanted: 38,
    hasContributing: true,
    topics: ["go", "cli", "github", "developer-tools"],
    humanMerged: 58,
    externalShare: 0.49,
    externalRejects: 9,
    botCount: 6,
    baseMergeHours: 14.5,
    sampleTitles: [
      "Add --json mergeStateStatus field to gh pr list",
      "Fix pager reset when exiting gh run watch early",
      "Support enterprise hostname override in gh auth token",
      "Improve error hint when branch has no upstream",
      "Add completion for workflow dispatch inputs",
    ],
  },
  {
    owner: "vitest-dev",
    name: "vitest",
    description: "Next-generation testing framework powered by Vite with native ESM and TypeScript support.",
    language: "TypeScript",
    license: "MIT",
    stars: 14900,
    forks: 1380,
    openIssues: 480,
    goodFirstIssues: 16,
    helpWanted: 31,
    hasContributing: true,
    topics: ["typescript", "testing", "vite", "developer-tools"],
    humanMerged: 81,
    externalShare: 0.58,
    externalRejects: 8,
    botCount: 5,
    baseMergeHours: 6.1,
    sampleTitles: [
      "fix(browser): forward console.table args in Playwright provider",
      "feat(expect): add toHaveBeenCalledExactlyOnceWith matcher",
      "fix(coverage): normalize Windows drive letter in v8 report",
      "feat(ui): add keyboard shortcut to re-run failed tests",
      "fix(mock): restore spy implementation after vi.resetAllMocks",
    ],
  },
  {
    owner: "zed-industries",
    name: "zed",
    description: "High-performance, multiplayer code editor from the creators of Atom and Tree-sitter.",
    language: "Rust",
    license: "GPL-3.0",
    stars: 61500,
    forks: 4100,
    openIssues: 2900,
    goodFirstIssues: 24,
    helpWanted: 55,
    hasContributing: true,
    topics: ["rust", "editor", "developer-tools", "tree-sitter"],
    humanMerged: 185,
    externalShare: 0.42,
    externalRejects: 16,
    botCount: 8,
    baseMergeHours: 9.6,
    sampleTitles: [
      "vim: support text object selection for markdown fenced blocks",
      "git: show ahead/behind counts in branch switcher",
      "language: add Go struct tag syntax highlighting",
      "terminal: preserve selection on viewport scroll",
      "lsp: forward workspace/didChangeWatchedFiles for renamed dirs",
    ],
  },
  {
    owner: "fastapi",
    name: "fastapi",
    description: "High-performance Python web framework for building APIs with standard type hints.",
    language: "Python",
    license: "MIT",
    stars: 84100,
    forks: 7200,
    openIssues: 290,
    goodFirstIssues: 8,
    helpWanted: 15,
    hasContributing: true,
    topics: ["python", "api", "web-framework", "openapi", "pydantic"],
    humanMerged: 52,
    externalShare: 0.71,
    externalRejects: 10,
    botCount: 5,
    baseMergeHours: 16.0,
    sampleTitles: [
      "Fix OpenAPI schema generation for Annotated Query defaults",
      "Support strict mode in WebSocket dependency injection",
      "Update Spanish translation for background tasks guide",
      "Preserve response_model_exclude_unset with union types",
      "Add test coverage for async generator yield cleanup",
    ],
  },
  {
    owner: "caddyserver",
    name: "caddy",
    description: "Fast and extensible multi-platform HTTP/1-2-3 web server with automatic HTTPS.",
    language: "Go",
    license: "Apache-2.0",
    stars: 64300,
    forks: 4300,
    openIssues: 195,
    goodFirstIssues: 7,
    helpWanted: 22,
    hasContributing: true,
    topics: ["go", "http", "web-server", "tls", "reverse-proxy"],
    humanMerged: 44,
    externalShare: 0.64,
    externalRejects: 4,
    botCount: 3,
    baseMergeHours: 7.4,
    sampleTitles: [
      "reverseproxy: add configurable dial fallback timeout",
      "caddyfile: allow named matchers inside handle_errors",
      "logging: redact authorization header in structured json logs",
      "tls: expose OCSP staple age metric in Prometheus collector",
      "fileserver: fix ETag quoting for precompressed brotli assets",
    ],
  },
  {
    owner: "duckdb",
    name: "duckdb",
    description: "In-process analytical SQL database management system designed for fast OLAP queries.",
    language: "C++",
    license: "MIT",
    stars: 29800,
    forks: 2450,
    openIssues: 1120,
    goodFirstIssues: 10,
    helpWanted: 25,
    hasContributing: true,
    topics: ["cpp", "sql", "database", "analytics", "parquet"],
    humanMerged: 142,
    externalShare: 0.36,
    externalRejects: 12,
    botCount: 5,
    baseMergeHours: 18.5,
    sampleTitles: [
      "Add zstd compression level option to COPY TO PARQUET",
      "Fix timestamp_tz cast overflow near epoch boundaries",
      "Optimize hash join probe for single-column integer keys",
      "Support glob patterns in read_ndjson_auto",
      "Add Python relation helper for explain analyze",
    ],
  },
  {
    owner: "lucide-icons",
    name: "lucide",
    description: "Beautiful and consistent open-source icon toolkit made by the community.",
    language: "TypeScript",
    license: "ISC",
    stars: 17400,
    forks: 820,
    openIssues: 210,
    goodFirstIssues: 22,
    helpWanted: 48,
    hasContributing: true,
    topics: ["icons", "svg", "react", "design-system", "typescript"],
    humanMerged: 63,
    externalShare: 0.78,
    externalRejects: 9,
    botCount: 4,
    baseMergeHours: 5.2,
    sampleTitles: [
      "feat(icons): add git-pull-request-create-arrow icon",
      "fix(lucide-react): forward ref typing for React 19",
      "feat(icons): add square-dashed-kanban icon",
      "fix(build): strip redundant stroke-opacity attributes",
      "docs(packages): add Svelte 5 snippet usage example",
    ],
  },
  {
    owner: "pola-rs",
    name: "polars",
    description: "Dataframes powered by a multithreaded, vectorized query engine, written in Rust.",
    language: "Rust",
    license: "MIT",
    stars: 34100,
    forks: 2210,
    openIssues: 1840,
    goodFirstIssues: 19,
    helpWanted: 44,
    hasContributing: true,
    topics: ["rust", "python", "dataframes", "analytics", "arrow"],
    humanMerged: 134,
    externalShare: 0.45,
    externalRejects: 11,
    botCount: 6,
    baseMergeHours: 7.9,
    sampleTitles: [
      "feat(python): support lazy group_by_dynamic closed='none'",
      "fix(rust): handle empty categorical chunk in vertical concat",
      "perf(parquet): skip dictionary decode for all-null pages",
      "fix(sql): support ILIKE escape character in SQLContext",
      "docs(expressions): add rolling_quantile example",
    ],
  },
  {
    owner: "supabase",
    name: "supabase",
    description: "The Postgres development platform: auth, instant APIs, edge functions, and realtime.",
    language: "TypeScript",
    license: "Apache-2.0",
    stars: 82600,
    forks: 8600,
    openIssues: 940,
    goodFirstIssues: 15,
    helpWanted: 33,
    hasContributing: true,
    topics: ["postgresql", "typescript", "database", "auth", "developer-tools"],
    humanMerged: 168,
    externalShare: 0.34,
    externalRejects: 14,
    botCount: 11,
    baseMergeHours: 12.1,
    sampleTitles: [
      "studio: preserve SQL editor cursor when switching tabs",
      "docs: add pgvector HNSW index tuning guide",
      "fix(studio): display RLS policy check expression diff",
      "feat(cli): add --db-url flag to migration squash",
      "fix(storage): validate bucket name length before submit",
    ],
  },
  {
    owner: "tauri-apps",
    name: "tauri",
    description: "Build smaller, faster, and more secure desktop and mobile applications with a web frontend.",
    language: "Rust",
    license: "MIT",
    stars: 92400,
    forks: 2850,
    openIssues: 780,
    goodFirstIssues: 17,
    helpWanted: 39,
    hasContributing: true,
    topics: ["rust", "desktop", "webview", "typescript", "cross-platform"],
    humanMerged: 76,
    externalShare: 0.54,
    externalRejects: 7,
    botCount: 9,
    baseMergeHours: 10.4,
    sampleTitles: [
      "fix(core): respect window minInnerSize on Wayland",
      "feat(cli): emit JSON summary for bundle artifacts",
      "fix(android): handle back gesture in nested webview",
      "feat(tray): expose menu item accelerator on macOS",
      "fix(ipc): avoid extra clone on binary response payload",
    ],
  },
  {
    owner: "vercel",
    name: "ai",
    description: "The AI Toolkit for TypeScript: unified provider API and streaming UI primitives.",
    language: "TypeScript",
    license: "Apache-2.0",
    stars: 15600,
    forks: 2300,
    openIssues: 310,
    goodFirstIssues: 9,
    helpWanted: 18,
    hasContributing: true,
    topics: ["typescript", "ai", "llm", "streaming", "sdk"],
    humanMerged: 92,
    externalShare: 0.51,
    externalRejects: 10,
    botCount: 7,
    baseMergeHours: 6.8,
    sampleTitles: [
      "feat(provider): add structured output schema support for tool calls",
      "fix(core): flush final text delta before stream abort",
      "feat(react): expose stop reason on useChat finish callback",
      "fix(google): map safety ratings in streamObject metadata",
      "docs(cookbook): add multi-step tool approval example",
    ],
  },
  {
    owner: "oven-sh",
    name: "bun",
    description: "Incredibly fast JavaScript runtime, bundler, test runner, and package manager.",
    language: "Zig",
    license: "MIT",
    stars: 78300,
    forks: 3120,
    openIssues: 2100,
    goodFirstIssues: 13,
    helpWanted: 29,
    hasContributing: true,
    topics: ["zig", "javascript", "runtime", "bundler", "developer-tools"],
    humanMerged: 148,
    externalShare: 0.39,
    externalRejects: 13,
    botCount: 6,
    baseMergeHours: 11.8,
    sampleTitles: [
      "fix(node:fs): match Node behavior for cpSync dereference",
      "feat(test): support test.concurrent.each table syntax",
      "fix(install): handle scoped registry auth token in .npmrc",
      "fix(http): preserve trailer headers in chunked responses",
      "feat(sqlite): expose serialize/deserialize buffer helpers",
    ],
  },
  {
    owner: "tailwindlabs",
    name: "tailwindcss",
    description: "A utility-first CSS framework for rapid UI development.",
    language: "Rust",
    license: "MIT",
    stars: 87900,
    forks: 4520,
    openIssues: 95,
    goodFirstIssues: 4,
    helpWanted: 9,
    hasContributing: true,
    topics: ["css", "rust", "typescript", "design-system", "ui"],
    humanMerged: 54,
    externalShare: 0.33,
    externalRejects: 6,
    botCount: 3,
    baseMergeHours: 8.9,
    sampleTitles: [
      "fix(oxide): scan template literals inside .mdx files",
      "fix(css): preserve @starting-style ordering in cascade",
      "feat(cli): add --map flag for sourcemap output",
      "fix(intellisense): resolve theme inline custom properties",
      "test(variants): cover nested group-has selector output",
    ],
  },
];

const EXTERNAL_AUTHORS = [
  "mira-dev",
  "kieran-o",
  "sana-k",
  "devon-r",
  "tomasz-b",
  "hana-w",
  "priya-n",
  "lukas-m",
  "elena-v",
  "rafi-c",
  "noah-t",
  "yuki-s",
];

function buildSyntheticPrs(spec: SeedSpec, now: Date): RawPullRequest[] {
  const prs: RawPullRequest[] = [];
  let prNumber = 4200 + (spec.stars % 900);
  const externalMergedTarget = Math.round(spec.humanMerged * spec.externalShare);

  // Deterministic pseudo-random helper per repo
  let seed = spec.stars + spec.humanMerged * 17;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < spec.humanMerged; i++) {
    const isExternal = i < externalMergedTarget;
    const daysAgo = Math.floor(rand() * 29.5);
    const hoursJitter = Math.floor(rand() * 22);
    const mergedAtMs =
      now.getTime() - daysAgo * 86_400_000 - hoursJitter * 3_600_000;
    const durationMultiplier = 0.35 + rand() * 1.9;
    const mergeHours = Math.max(0.4, spec.baseMergeHours * durationMultiplier);
    const createdAtMs = mergedAtMs - mergeHours * 3_600_000;

    const authorLogin = isExternal
      ? EXTERNAL_AUTHORS[i % EXTERNAL_AUTHORS.length]
      : `${spec.owner}-core-${(i % 4) + 1}`;
    const association = isExternal
      ? i % 3 === 0
        ? "FIRST_TIME_CONTRIBUTOR"
        : "CONTRIBUTOR"
      : "MEMBER";

    const title =
      spec.sampleTitles[i % spec.sampleTitles.length] +
      (i >= spec.sampleTitles.length ? ` (#${prNumber})` : "");

    prs.push({
      number: prNumber,
      title: i < spec.sampleTitles.length ? spec.sampleTitles[i] : title,
      url: `https://github.com/${spec.owner}/${spec.name}/pull/${prNumber}`,
      state: "MERGED",
      createdAt: new Date(createdAtMs).toISOString(),
      mergedAt: new Date(mergedAtMs).toISOString(),
      closedAt: new Date(mergedAtMs).toISOString(),
      authorLogin,
      authorType: "User",
      authorAssociation: association,
    });
    prNumber -= 1;
  }

  for (let i = 0; i < spec.externalRejects; i++) {
    const daysAgo = Math.floor(rand() * 28);
    const closedMs = now.getTime() - daysAgo * 86_400_000;
    prs.push({
      number: prNumber--,
      title: `WIP experiment ${i + 1}`,
      url: `https://github.com/${spec.owner}/${spec.name}/pull/${prNumber}`,
      state: "CLOSED",
      createdAt: new Date(closedMs - 48 * 3_600_000).toISOString(),
      mergedAt: null,
      closedAt: new Date(closedMs).toISOString(),
      authorLogin: EXTERNAL_AUTHORS[(i + 5) % EXTERNAL_AUTHORS.length],
      authorType: "User",
      authorAssociation: "NONE",
    });
  }

  for (let i = 0; i < spec.botCount; i++) {
    const daysAgo = Math.floor(rand() * 28);
    const mergedMs = now.getTime() - daysAgo * 86_400_000;
    prs.push({
      number: prNumber--,
      title: `chore(deps): bump dependency ${i + 1}`,
      url: `https://github.com/${spec.owner}/${spec.name}/pull/${prNumber}`,
      state: "MERGED",
      createdAt: new Date(mergedMs - 1_800_000).toISOString(),
      mergedAt: new Date(mergedMs).toISOString(),
      closedAt: new Date(mergedMs).toISOString(),
      authorLogin: i % 2 === 0 ? "dependabot[bot]" : "renovate[bot]",
      authorType: "Bot",
      authorAssociation: "NONE",
    });
  }

  return prs;
}

async function main() {
  await ensureSchema();
  const db = getDb();
  const now = new Date();
  const runId = crypto.randomUUID();

  await db.insert(syncRuns).values({
    id: runId,
    stage: "seed",
    status: "running",
    itemsProcessed: 0,
    startedAt: now.getTime(),
  });

  for (const spec of SEEDS) {
    const repoId = `${spec.owner}/${spec.name}`.toLowerCase();
    const fullName = `${spec.owner}/${spec.name}`;
    const prs = buildSyntheticPrs(spec, now);
    const metrics = computeRepoMetrics(prs, {
      now,
      goodFirstIssueCount: spec.goodFirstIssues,
      helpWantedCount: spec.helpWanted,
      hasContributingGuide: spec.hasContributing,
      isArchived: false,
    });

    await db
      .insert(repositories)
      .values({
        id: repoId,
        owner: spec.owner,
        name: spec.name,
        fullName,
        description: spec.description,
        htmlUrl: `https://github.com/${fullName}`,
        primaryLanguage: spec.language,
        license: spec.license,
        stars: spec.stars,
        forks: spec.forks,
        openIssuesCount: spec.openIssues,
        goodFirstIssueCount: spec.goodFirstIssues,
        helpWantedCount: spec.helpWanted,
        hasContributingGuide: spec.hasContributing,
        isArchived: false,
        mergedPrs30d: metrics.mergedPrs30d,
        closedUnmergedPrs30d: metrics.closedUnmergedPrs30d,
        externalMergedPrs30d: metrics.externalMergedPrs30d,
        externalClosedPrs30d: metrics.externalClosedPrs30d,
        externalMergeRate: metrics.externalMergeRate,
        medianMergeHours: metrics.medianMergeHours,
        p90MergeHours: metrics.p90MergeHours,
        uniqueExternalContributors30d: metrics.uniqueExternalContributors30d,
        botPrRatio: metrics.botPrRatio,
        velocityScore: metrics.velocityScore,
        lastPrMergedAt: metrics.lastPrMergedAt,
        enrichedAt: now.getTime(),
        updatedAt: now.getTime(),
      })
      .onConflictDoUpdate({
        target: repositories.id,
        set: {
          description: spec.description,
          primaryLanguage: spec.language,
          stars: spec.stars,
          forks: spec.forks,
          goodFirstIssueCount: spec.goodFirstIssues,
          helpWantedCount: spec.helpWanted,
          mergedPrs30d: metrics.mergedPrs30d,
          externalMergedPrs30d: metrics.externalMergedPrs30d,
          externalMergeRate: metrics.externalMergeRate,
          medianMergeHours: metrics.medianMergeHours,
          p90MergeHours: metrics.p90MergeHours,
          uniqueExternalContributors30d: metrics.uniqueExternalContributors30d,
          botPrRatio: metrics.botPrRatio,
          velocityScore: metrics.velocityScore,
          lastPrMergedAt: metrics.lastPrMergedAt,
          enrichedAt: now.getTime(),
          updatedAt: now.getTime(),
        },
      });

    await db.delete(repoTopics).where(eq(repoTopics.repoId, repoId));
    await db
      .insert(repoTopics)
      .values(spec.topics.map((topic) => ({ repoId, topic })));

    await db
      .delete(repoDailyActivity)
      .where(eq(repoDailyActivity.repoId, repoId));
    await db.insert(repoDailyActivity).values(
      metrics.dailyActivity.map((d) => ({
        repoId,
        date: d.date,
        humanMergedCount: d.humanMergedCount,
        externalMergedCount: d.externalMergedCount,
      }))
    );

    await db.delete(repoPrSamples).where(eq(repoPrSamples.repoId, repoId));
    if (metrics.prSamples.length > 0) {
      await db.insert(repoPrSamples).values(
        metrics.prSamples.map((s) => ({
          id: `${repoId}#${s.number}`,
          repoId,
          number: s.number,
          title: s.title,
          url: s.url,
          authorLogin: s.authorLogin,
          authorAssociation: s.authorAssociation,
          mergeHours: s.mergeHours,
          mergedAt: s.mergedAt,
        }))
      );
    }
  }

  await db
    .update(syncRuns)
    .set({
      status: "success",
      itemsProcessed: SEEDS.length,
      finishedAt: Date.now(),
    })
    .where(eq(syncRuns.id, runId));

  console.log(`[seed] Seeded ${SEEDS.length} repositories into local database.`);
}

main();
