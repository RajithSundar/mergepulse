import { eq } from "drizzle-orm";
import { getDb, ensureSchema } from "@/db";
import {
  repositories,
  repoTopics,
  repoDailyActivity,
  repoPrSamples,
} from "@/db/schema";
import { computeRepoMetrics, type RawPullRequest } from "./metrics";

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";

interface GraphQLPrNode {
  number: number;
  title: string;
  url: string;
  state: "MERGED" | "CLOSED" | "OPEN";
  createdAt: string;
  mergedAt: string | null;
  closedAt: string | null;
  authorAssociation: string;
  author: {
    __typename: string;
    login: string;
  } | null;
}

interface GraphQLRepoNode {
  id: string;
  name: string;
  nameWithOwner: string;
  description: string | null;
  url: string;
  stargazerCount: number;
  forkCount: number;
  isArchived: boolean;
  isFork: boolean;
  owner: { login: string };
  primaryLanguage: { name: string } | null;
  licenseInfo: { spdxId: string | null; name: string } | null;
  repositoryTopics: {
    nodes: Array<{ topic: { name: string } }>;
  };
  openIssues: { totalCount: number };
  goodFirstIssues: { totalCount: number };
  helpWantedIssues: { totalCount: number };
  contributingRoot: { __typename: string } | null;
  contributingGithub: { __typename: string } | null;
  pullRequests: {
    nodes: GraphQLPrNode[];
  };
}

export interface EnrichResult {
  fullName: string;
  velocityScore: number;
  mergedPrs30d: number;
  externalMergedPrs30d: number;
}

const REPO_FRAGMENT = `
  id
  name
  nameWithOwner
  description
  url
  stargazerCount
  forkCount
  isArchived
  isFork
  owner { login }
  primaryLanguage { name }
  licenseInfo { spdxId name }
  repositoryTopics(first: 10) {
    nodes { topic { name } }
  }
  openIssues: issues(states: OPEN) { totalCount }
  goodFirstIssues: issues(states: OPEN, labels: ["good first issue", "good-first-issue"]) { totalCount }
  helpWantedIssues: issues(states: OPEN, labels: ["help wanted", "help-wanted"]) { totalCount }
  contributingRoot: object(expression: "HEAD:CONTRIBUTING.md") { __typename }
  contributingGithub: object(expression: "HEAD:.github/CONTRIBUTING.md") { __typename }
  pullRequests(first: 80, states: [MERGED, CLOSED], orderBy: { field: UPDATED_AT, direction: DESC }) {
    nodes {
      number
      title
      url
      state
      createdAt
      mergedAt
      closedAt
      authorAssociation
      author {
        __typename
        login
      }
    }
  }
`;

export function parseRepoIdentifier(
  input: string
): { owner: string; name: string } | null {
  const trimmed = input.trim().replace(/\/+$/, "");
  const urlMatch = trimmed.match(
    /^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?(?:\/.*)?$/i
  );
  if (urlMatch) {
    return { owner: urlMatch[1], name: urlMatch[2] };
  }
  const slugMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch) {
    return { owner: slugMatch[1], name: slugMatch[2] };
  }
  return null;
}

async function graphqlRequest<T>(
  query: string,
  token: string,
  retries = 2
): Promise<{ data: T; rateLimitRemaining: number | null }> {
  let attempt = 0;
  while (true) {
    const res = await fetch(GITHUB_GRAPHQL_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        "User-Agent": "MergePulse/0.1",
      },
      body: JSON.stringify({ query }),
    });

    const remainingHeader = res.headers.get("x-ratelimit-remaining");
    const rateLimitRemaining = remainingHeader ? Number(remainingHeader) : null;

    if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < retries) {
      attempt += 1;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      continue;
    }

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`GitHub GraphQL error ${res.status}: ${body.slice(0, 300)}`);
    }

    const json = (await res.json()) as {
      data?: T;
      errors?: Array<{ message: string; type?: string }>;
    };

    if (!json.data) {
      throw new Error(
        `GitHub GraphQL returned no data: ${json.errors?.map((e) => e.message).join("; ") ?? "unknown"}`
      );
    }

    return { data: json.data, rateLimitRemaining };
  }
}

export async function persistRepoNode(node: GraphQLRepoNode): Promise<EnrichResult> {
  await ensureSchema();
  const db = getDb();
  const now = Date.now();

  const rawPrs: RawPullRequest[] = (node.pullRequests?.nodes ?? []).map((pr) => ({
    number: pr.number,
    title: pr.title,
    url: pr.url,
    state: pr.state,
    createdAt: pr.createdAt,
    mergedAt: pr.mergedAt,
    closedAt: pr.closedAt,
    authorLogin: pr.author?.login ?? null,
    authorType: pr.author?.__typename ?? null,
    authorAssociation: pr.authorAssociation,
  }));

  const hasContributingGuide = Boolean(
    node.contributingRoot || node.contributingGithub
  );

  const metrics = computeRepoMetrics(rawPrs, {
    now: new Date(now),
    goodFirstIssueCount: node.goodFirstIssues?.totalCount ?? 0,
    helpWantedCount: node.helpWantedIssues?.totalCount ?? 0,
    hasContributingGuide,
    isArchived: node.isArchived,
  });

  const repoId = node.nameWithOwner.toLowerCase();

  await db
    .insert(repositories)
    .values({
      id: repoId,
      owner: node.owner.login,
      name: node.name,
      fullName: node.nameWithOwner,
      description: node.description,
      htmlUrl: node.url,
      primaryLanguage: node.primaryLanguage?.name ?? null,
      license: node.licenseInfo?.spdxId ?? node.licenseInfo?.name ?? null,
      stars: node.stargazerCount,
      forks: node.forkCount,
      openIssuesCount: node.openIssues?.totalCount ?? 0,
      goodFirstIssueCount: node.goodFirstIssues?.totalCount ?? 0,
      helpWantedCount: node.helpWantedIssues?.totalCount ?? 0,
      hasContributingGuide,
      isArchived: node.isArchived,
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
      enrichedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: repositories.id,
      set: {
        description: node.description,
        primaryLanguage: node.primaryLanguage?.name ?? null,
        license: node.licenseInfo?.spdxId ?? node.licenseInfo?.name ?? null,
        stars: node.stargazerCount,
        forks: node.forkCount,
        openIssuesCount: node.openIssues?.totalCount ?? 0,
        goodFirstIssueCount: node.goodFirstIssues?.totalCount ?? 0,
        helpWantedCount: node.helpWantedIssues?.totalCount ?? 0,
        hasContributingGuide,
        isArchived: node.isArchived,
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
        enrichedAt: now,
        updatedAt: now,
      },
    });

  // Replace topics
  await db.delete(repoTopics).where(eq(repoTopics.repoId, repoId));
  const topicNames = Array.from(
    new Set(
      (node.repositoryTopics?.nodes ?? [])
        .map((n) => n.topic.name.toLowerCase())
        .filter(Boolean)
    )
  );
  if (topicNames.length > 0) {
    await db
      .insert(repoTopics)
      .values(topicNames.map((topic) => ({ repoId, topic })));
  }

  // Replace daily activity
  await db.delete(repoDailyActivity).where(eq(repoDailyActivity.repoId, repoId));
  if (metrics.dailyActivity.length > 0) {
    await db.insert(repoDailyActivity).values(
      metrics.dailyActivity.map((d) => ({
        repoId,
        date: d.date,
        humanMergedCount: d.humanMergedCount,
        externalMergedCount: d.externalMergedCount,
      }))
    );
  }

  // Replace PR samples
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

  return {
    fullName: node.nameWithOwner,
    velocityScore: metrics.velocityScore,
    mergedPrs30d: metrics.mergedPrs30d,
    externalMergedPrs30d: metrics.externalMergedPrs30d,
  };
}

export async function enrichRepoBatch(
  repos: Array<{ owner: string; name: string }>,
  token: string
): Promise<{ results: EnrichResult[]; rateLimitRemaining: number | null }> {
  if (repos.length === 0) return { results: [], rateLimitRemaining: null };

  const aliases = repos
    .map(
      (r, idx) =>
        `r${idx}: repository(owner: ${JSON.stringify(r.owner)}, name: ${JSON.stringify(r.name)}) { ${REPO_FRAGMENT} }`
    )
    .join("\n");

  const query = `query { ${aliases} }`;
  const { data, rateLimitRemaining } = await graphqlRequest<
    Record<string, GraphQLRepoNode | null>
  >(query, token);

  const results: EnrichResult[] = [];
  for (const node of Object.values(data)) {
    if (!node || node.isFork) continue;
    const saved = await persistRepoNode(node);
    results.push(saved);
  }

  return { results, rateLimitRemaining };
}

export async function enrichSingleRepo(
  owner: string,
  name: string,
  token: string
): Promise<EnrichResult | null> {
  const { results } = await enrichRepoBatch([{ owner, name }], token);
  return results[0] ?? null;
}
