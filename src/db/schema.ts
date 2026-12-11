import {
  sqliteTable,
  text,
  integer,
  real,
  index,
  primaryKey,
} from "drizzle-orm/sqlite-core";

export const repoCandidates = sqliteTable(
  "repo_candidates",
  {
    fullName: text("full_name").primaryKey(),
    prEventCount: integer("pr_event_count").notNull().default(0),
    uniqueActors: integer("unique_actors").notNull().default(0),
    lastSeenAt: integer("last_seen_at").notNull(),
    lastEnrichedAt: integer("last_enriched_at"),
  },
  (table) => [
    index("idx_candidates_events").on(table.prEventCount),
    index("idx_candidates_enriched").on(table.lastEnrichedAt),
  ]
);

export const repositories = sqliteTable(
  "repositories",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    name: text("name").notNull(),
    fullName: text("full_name").notNull().unique(),
    description: text("description"),
    htmlUrl: text("html_url").notNull(),
    primaryLanguage: text("primary_language"),
    license: text("license"),
    stars: integer("stars").notNull().default(0),
    forks: integer("forks").notNull().default(0),
    openIssuesCount: integer("open_issues_count").notNull().default(0),
    goodFirstIssueCount: integer("good_first_issue_count").notNull().default(0),
    helpWantedCount: integer("help_wanted_count").notNull().default(0),
    hasContributingGuide: integer("has_contributing_guide", { mode: "boolean" })
      .notNull()
      .default(false),
    isArchived: integer("is_archived", { mode: "boolean" })
      .notNull()
      .default(false),
    mergedPrs30d: integer("merged_prs_30d").notNull().default(0),
    closedUnmergedPrs30d: integer("closed_unmerged_prs_30d")
      .notNull()
      .default(0),
    externalMergedPrs30d: integer("external_merged_prs_30d")
      .notNull()
      .default(0),
    externalClosedPrs30d: integer("external_closed_prs_30d")
      .notNull()
      .default(0),
    externalMergeRate: real("external_merge_rate").notNull().default(0),
    medianMergeHours: real("median_merge_hours"),
    p90MergeHours: real("p90_merge_hours"),
    uniqueExternalContributors30d: integer("unique_external_contributors_30d")
      .notNull()
      .default(0),
    botPrRatio: real("bot_pr_ratio").notNull().default(0),
    velocityScore: integer("velocity_score").notNull().default(0),
    lastPrMergedAt: integer("last_pr_merged_at"),
    enrichedAt: integer("enriched_at").notNull(),
    updatedAt: integer("updated_at").notNull(),
  },
  (table) => [
    index("idx_repos_velocity").on(table.velocityScore),
    index("idx_repos_language").on(table.primaryLanguage),
    index("idx_repos_merged").on(table.mergedPrs30d),
    index("idx_repos_external_merged").on(table.externalMergedPrs30d),
    index("idx_repos_median_hours").on(table.medianMergeHours),
    index("idx_repos_stars").on(table.stars),
  ]
);

export const repoTopics = sqliteTable(
  "repo_topics",
  {
    repoId: text("repo_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    topic: text("topic").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.repoId, table.topic] }),
    index("idx_topics_topic").on(table.topic),
  ]
);

export const repoDailyActivity = sqliteTable(
  "repo_daily_activity",
  {
    repoId: text("repo_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    date: text("date").notNull(), // YYYY-MM-DD
    humanMergedCount: integer("human_merged_count").notNull().default(0),
    externalMergedCount: integer("external_merged_count").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.repoId, table.date] }),
    index("idx_daily_repo").on(table.repoId),
  ]
);

export const repoPrSamples = sqliteTable(
  "repo_pr_samples",
  {
    id: text("id").primaryKey(),
    repoId: text("repo_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    authorLogin: text("author_login").notNull(),
    authorAssociation: text("author_association").notNull(),
    mergeHours: real("merge_hours").notNull(),
    mergedAt: integer("merged_at").notNull(),
  },
  (table) => [index("idx_samples_repo").on(table.repoId)]
);

export const syncRuns = sqliteTable("sync_runs", {
  id: text("id").primaryKey(),
  stage: text("stage").notNull(), // "discover" | "enrich" | "seed"
  status: text("status").notNull(), // "running" | "success" | "failed"
  itemsProcessed: integer("items_processed").notNull().default(0),
  rateLimitRemaining: integer("rate_limit_remaining"),
  errorMessage: text("error_message"),
  startedAt: integer("started_at").notNull(),
  finishedAt: integer("finished_at"),
});

export const universities = sqliteTable(
  "universities",
  {
    slug: text("slug").primaryKey(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    country: text("country").notNull(),
    rankingCategory: text("ranking_category").notNull(), // "NIRF India" | "Global"
    rankingPosition: integer("ranking_position").notNull(),
    domain: text("domain").notNull(),
    githubOrgs: text("github_orgs").notNull().default("[]"), // JSON string[]
  },
  (table) => [
    index("idx_unis_category").on(table.rankingCategory),
    index("idx_unis_rank").on(table.rankingPosition),
  ]
);

export const repoUniversities = sqliteTable(
  "repo_universities",
  {
    repoId: text("repo_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    universitySlug: text("university_slug")
      .notNull()
      .references(() => universities.slug, { onDelete: "cascade" }),
    submittedBy: text("submitted_by").notNull().default("system"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.repoId, table.universitySlug] }),
    index("idx_repo_unis_slug").on(table.universitySlug),
  ]
);

export const repoSubmissions = sqliteTable(
  "repo_submissions",
  {
    id: text("id").primaryKey(),
    fullName: text("full_name").notNull(),
    universitySlug: text("university_slug"),
    note: text("note"),
    submittedBy: text("submitted_by").notNull().default("anonymous"),
    status: text("status").notNull().default("pending"), // "indexed" | "pending"
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("idx_submissions_status").on(table.status)]
);

export const universityRequests = sqliteTable(
  "university_requests",
  {
    id: text("id").primaryKey(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    shortName: text("short_name").notNull(),
    country: text("country").notNull(),
    rankingCategory: text("ranking_category").notNull().default("Community"),
    domain: text("domain").notNull(),
    githubOrgs: text("github_orgs").notNull().default("[]"),
    submittedBy: text("submitted_by").notNull().default("anonymous"),
    status: text("status").notNull().default("pending"),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [index("idx_uni_req_status").on(table.status)]
);

export const userProfiles = sqliteTable(
  "user_profiles",
  {
    login: text("login").primaryKey(),
    name: text("name"),
    avatarUrl: text("avatar_url").notNull().default(""),
    universitySlug: text("university_slug"),
    mergedPrs90d: integer("merged_prs_90d").notNull().default(0),
    openPrs90d: integer("open_prs_90d").notNull().default(0),
    mergepulsePrs90d: integer("mergepulse_prs_90d").notNull().default(0),
    currentStreakDays: integer("current_streak_days").notNull().default(0),
    longestStreakDays: integer("longest_streak_days").notNull().default(0),
    activityScore: integer("activity_score").notNull().default(0),
    lastSyncedAt: integer("last_synced_at").notNull(),
  },
  (table) => [index("idx_user_activity_score").on(table.activityScore)]
);

export const userTrackedRepos = sqliteTable(
  "user_tracked_repos",
  {
    login: text("login").notNull(),
    repoId: text("repo_id").notNull(),
    fullName: text("full_name").notNull(),
    startedAt: integer("started_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.login, table.repoId] }),
    index("idx_tracked_login").on(table.login),
  ]
);

export const userContributions = sqliteTable(
  "user_contributions",
  {
    id: text("id").primaryKey(), // login:owner/repo#number
    login: text("login").notNull(),
    repoFullName: text("repo_full_name").notNull(),
    prNumber: integer("pr_number").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    state: text("state").notNull(), // "MERGED" | "OPEN" | "CLOSED"
    viaMergePulse: integer("via_mergepulse", { mode: "boolean" })
      .notNull()
      .default(false),
    activityDate: text("activity_date").notNull(), // YYYY-MM-DD
    occurredAt: integer("occurred_at").notNull(),
  },
  (table) => [
    index("idx_contrib_login").on(table.login),
    index("idx_contrib_date").on(table.activityDate),
  ]
);

export const hallOfFame = sqliteTable("hall_of_fame", {
  seatNumber: integer("seat_number").primaryKey(), // 1..10
  login: text("login").notNull().unique(),
  name: text("name"),
  avatarUrl: text("avatar_url").notNull().default(""),
  repoFullName: text("repo_full_name").notNull(),
  prNumber: integer("pr_number").notNull(),
  prTitle: text("pr_title").notNull(),
  prUrl: text("pr_url").notNull(),
  prState: text("pr_state").notNull(), // "MERGED" | "OPEN"
  claimedAt: integer("claimed_at").notNull(),
});

export const userBookmarks = sqliteTable(
  "user_bookmarks",
  {
    login: text("login").notNull(),
    repoId: text("repo_id")
      .notNull()
      .references(() => repositories.id, { onDelete: "cascade" }),
    createdAt: integer("created_at").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.login, table.repoId] }),
    index("idx_bookmarks_login").on(table.login),
  ]
);

export const repoDeepProfiles = sqliteTable("repo_deep_profiles", {
  repoId: text("repo_id")
    .primaryKey()
    .references(() => repositories.id, { onDelete: "cascade" }),
  readmeExcerpt: text("readme_excerpt").notNull().default(""),
  dependenciesJson: text("dependencies_json").notNull().default("[]"),
  archTagsJson: text("arch_tags_json").notNull().default("[]"),
  embeddingJson: text("embedding_json"),
  profiledAt: integer("profiled_at").notNull(),
});

export const userInterestProfiles = sqliteTable("user_interest_profiles", {
  login: text("login").primaryKey(),
  languagesJson: text("languages_json").notNull().default("{}"),
  topicsJson: text("topics_json").notNull().default("[]"),
  dependenciesJson: text("dependencies_json").notNull().default("[]"),
  archTagsJson: text("arch_tags_json").notNull().default("[]"),
  keywordsJson: text("keywords_json").notNull().default("[]"),
  reposAnalyzed: integer("repos_analyzed").notNull().default(0),
  updatedAt: integer("updated_at").notNull(),
});

export type RepositoryRow = typeof repositories.$inferSelect;
export type RepoDailyRow = typeof repoDailyActivity.$inferSelect;
export type RepoPrSampleRow = typeof repoPrSamples.$inferSelect;
export type SyncRunRow = typeof syncRuns.$inferSelect;
export type UniversityRow = typeof universities.$inferSelect;
