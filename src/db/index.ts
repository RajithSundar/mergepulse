import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";

let cachedClient: Client | null = null;
let cachedDb: LibSQLDatabase<typeof schema> | null = null;
let defaultSchemaPromise: Promise<void> | null = null;

function ensureLocalDir(url: string) {
  if (!url.startsWith("file:")) return;
  const filePath = url.slice("file:".length);
  if (filePath === ":memory:") return;
  const dir = path.dirname(
    path.resolve(/*turbopackIgnore: true*/ process.cwd(), filePath)
  );
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function createDb(url?: string, authToken?: string) {
  const dbUrl = url ?? process.env.DATABASE_URL ?? "file:./data/mergetank.db";
  ensureLocalDir(dbUrl);
  const client = createClient({
    url: dbUrl,
    authToken: authToken ?? process.env.DATABASE_AUTH_TOKEN,
  });
  return { client, db: drizzle(client, { schema }) };
}

export function getDb(): LibSQLDatabase<typeof schema> {
  if (!cachedDb) {
    const created = createDb();
    cachedClient = created.client;
    cachedDb = created.db;
  }
  return cachedDb;
}

export function getClient(): Client {
  if (!cachedClient) {
    getDb();
  }
  return cachedClient!;
}

export async function ensureSchema(client?: Client) {
  if (!client) {
    if (!defaultSchemaPromise) {
      defaultSchemaPromise = runSchemaMigration(getClient()).catch((err) => {
        defaultSchemaPromise = null;
        throw err;
      });
    }
    return defaultSchemaPromise;
  }
  return runSchemaMigration(client);
}

async function runSchemaMigration(c: Client) {
  const statements = [
    `CREATE TABLE IF NOT EXISTS repo_candidates (
      full_name TEXT PRIMARY KEY,
      pr_event_count INTEGER NOT NULL DEFAULT 0,
      unique_actors INTEGER NOT NULL DEFAULT 0,
      last_seen_at INTEGER NOT NULL,
      last_enriched_at INTEGER
    )`,
    `CREATE INDEX IF NOT EXISTS idx_candidates_events ON repo_candidates(pr_event_count)`,
    `CREATE INDEX IF NOT EXISTS idx_candidates_enriched ON repo_candidates(last_enriched_at)`,
    `CREATE TABLE IF NOT EXISTS repositories (
      id TEXT PRIMARY KEY,
      owner TEXT NOT NULL,
      name TEXT NOT NULL,
      full_name TEXT NOT NULL UNIQUE,
      description TEXT,
      html_url TEXT NOT NULL,
      primary_language TEXT,
      license TEXT,
      stars INTEGER NOT NULL DEFAULT 0,
      forks INTEGER NOT NULL DEFAULT 0,
      open_issues_count INTEGER NOT NULL DEFAULT 0,
      good_first_issue_count INTEGER NOT NULL DEFAULT 0,
      help_wanted_count INTEGER NOT NULL DEFAULT 0,
      has_contributing_guide INTEGER NOT NULL DEFAULT 0,
      is_archived INTEGER NOT NULL DEFAULT 0,
      merged_prs_30d INTEGER NOT NULL DEFAULT 0,
      closed_unmerged_prs_30d INTEGER NOT NULL DEFAULT 0,
      external_merged_prs_30d INTEGER NOT NULL DEFAULT 0,
      external_closed_prs_30d INTEGER NOT NULL DEFAULT 0,
      external_merge_rate REAL NOT NULL DEFAULT 0,
      median_merge_hours REAL,
      p90_merge_hours REAL,
      unique_external_contributors_30d INTEGER NOT NULL DEFAULT 0,
      bot_pr_ratio REAL NOT NULL DEFAULT 0,
      velocity_score INTEGER NOT NULL DEFAULT 0,
      last_pr_merged_at INTEGER,
      enriched_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_repos_velocity ON repositories(velocity_score)`,
    `CREATE INDEX IF NOT EXISTS idx_repos_language ON repositories(primary_language)`,
    `CREATE INDEX IF NOT EXISTS idx_repos_merged ON repositories(merged_prs_30d)`,
    `CREATE INDEX IF NOT EXISTS idx_repos_external_merged ON repositories(external_merged_prs_30d)`,
    `CREATE INDEX IF NOT EXISTS idx_repos_median_hours ON repositories(median_merge_hours)`,
    `CREATE INDEX IF NOT EXISTS idx_repos_stars ON repositories(stars)`,
    `CREATE TABLE IF NOT EXISTS repo_topics (
      repo_id TEXT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
      topic TEXT NOT NULL,
      PRIMARY KEY (repo_id, topic)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_topics_topic ON repo_topics(topic)`,
    `CREATE TABLE IF NOT EXISTS repo_daily_activity (
      repo_id TEXT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
      date TEXT NOT NULL,
      human_merged_count INTEGER NOT NULL DEFAULT 0,
      external_merged_count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (repo_id, date)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_daily_repo ON repo_daily_activity(repo_id)`,
    `CREATE TABLE IF NOT EXISTS repo_pr_samples (
      id TEXT PRIMARY KEY,
      repo_id TEXT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
      number INTEGER NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      author_login TEXT NOT NULL,
      author_association TEXT NOT NULL,
      merge_hours REAL NOT NULL,
      merged_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_samples_repo ON repo_pr_samples(repo_id)`,
    `CREATE TABLE IF NOT EXISTS sync_runs (
      id TEXT PRIMARY KEY,
      stage TEXT NOT NULL,
      status TEXT NOT NULL,
      items_processed INTEGER NOT NULL DEFAULT 0,
      rate_limit_remaining INTEGER,
      error_message TEXT,
      started_at INTEGER NOT NULL,
      finished_at INTEGER
    )`,
    `CREATE TABLE IF NOT EXISTS universities (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      country TEXT NOT NULL,
      ranking_category TEXT NOT NULL,
      ranking_position INTEGER NOT NULL,
      domain TEXT NOT NULL,
      github_orgs TEXT NOT NULL DEFAULT '[]'
    )`,
    `CREATE INDEX IF NOT EXISTS idx_unis_category ON universities(ranking_category)`,
    `CREATE INDEX IF NOT EXISTS idx_unis_rank ON universities(ranking_position)`,
    `CREATE TABLE IF NOT EXISTS repo_universities (
      repo_id TEXT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
      university_slug TEXT NOT NULL REFERENCES universities(slug) ON DELETE CASCADE,
      submitted_by TEXT NOT NULL DEFAULT 'system',
      created_at INTEGER NOT NULL,
      PRIMARY KEY (repo_id, university_slug)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_repo_unis_slug ON repo_universities(university_slug)`,
    `CREATE TABLE IF NOT EXISTS repo_submissions (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      university_slug TEXT,
      note TEXT,
      submitted_by TEXT NOT NULL DEFAULT 'anonymous',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_submissions_status ON repo_submissions(status)`,
    `CREATE TABLE IF NOT EXISTS university_requests (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      country TEXT NOT NULL,
      ranking_category TEXT NOT NULL DEFAULT 'Community',
      domain TEXT NOT NULL,
      github_orgs TEXT NOT NULL DEFAULT '[]',
      submitted_by TEXT NOT NULL DEFAULT 'anonymous',
      status TEXT NOT NULL DEFAULT 'pending',
      created_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_uni_req_status ON university_requests(status)`,
    `CREATE TABLE IF NOT EXISTS user_profiles (
      login TEXT PRIMARY KEY,
      name TEXT,
      avatar_url TEXT NOT NULL DEFAULT '',
      university_slug TEXT,
      merged_prs_90d INTEGER NOT NULL DEFAULT 0,
      open_prs_90d INTEGER NOT NULL DEFAULT 0,
      mergepulse_prs_90d INTEGER NOT NULL DEFAULT 0,
      current_streak_days INTEGER NOT NULL DEFAULT 0,
      longest_streak_days INTEGER NOT NULL DEFAULT 0,
      activity_score INTEGER NOT NULL DEFAULT 0,
      last_synced_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_user_activity_score ON user_profiles(activity_score)`,
    `CREATE TABLE IF NOT EXISTS user_tracked_repos (
      login TEXT NOT NULL,
      repo_id TEXT NOT NULL,
      full_name TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      PRIMARY KEY (login, repo_id)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_tracked_login ON user_tracked_repos(login)`,
    `CREATE TABLE IF NOT EXISTS user_contributions (
      id TEXT PRIMARY KEY,
      login TEXT NOT NULL,
      repo_full_name TEXT NOT NULL,
      pr_number INTEGER NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      state TEXT NOT NULL,
      via_mergepulse INTEGER NOT NULL DEFAULT 0,
      activity_date TEXT NOT NULL,
      occurred_at INTEGER NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_contrib_login ON user_contributions(login)`,
    `CREATE INDEX IF NOT EXISTS idx_contrib_date ON user_contributions(activity_date)`,
    `CREATE TABLE IF NOT EXISTS hall_of_fame (
      seat_number INTEGER PRIMARY KEY,
      login TEXT NOT NULL UNIQUE,
      name TEXT,
      avatar_url TEXT NOT NULL DEFAULT '',
      repo_full_name TEXT NOT NULL,
      pr_number INTEGER NOT NULL,
      pr_title TEXT NOT NULL,
      pr_url TEXT NOT NULL,
      pr_state TEXT NOT NULL,
      claimed_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS user_bookmarks (
      login TEXT NOT NULL,
      repo_id TEXT NOT NULL REFERENCES repositories(id) ON DELETE CASCADE,
      created_at INTEGER NOT NULL,
      PRIMARY KEY (login, repo_id)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_bookmarks_login ON user_bookmarks(login)`,
    `CREATE TABLE IF NOT EXISTS repo_deep_profiles (
      repo_id TEXT PRIMARY KEY REFERENCES repositories(id) ON DELETE CASCADE,
      readme_excerpt TEXT NOT NULL DEFAULT '',
      dependencies_json TEXT NOT NULL DEFAULT '[]',
      arch_tags_json TEXT NOT NULL DEFAULT '[]',
      embedding_json TEXT,
      profiled_at INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS user_interest_profiles (
      login TEXT PRIMARY KEY,
      languages_json TEXT NOT NULL DEFAULT '{}',
      topics_json TEXT NOT NULL DEFAULT '[]',
      dependencies_json TEXT NOT NULL DEFAULT '[]',
      arch_tags_json TEXT NOT NULL DEFAULT '[]',
      keywords_json TEXT NOT NULL DEFAULT '[]',
      repos_analyzed INTEGER NOT NULL DEFAULT 0,
      updated_at INTEGER NOT NULL
    )`,
  ];

  await c.batch(statements, "write");
}
