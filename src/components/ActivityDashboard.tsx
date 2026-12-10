"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Flame,
  GitPullRequest,
  Github,
  RefreshCw,
  Trophy,
} from "lucide-react";
import type { ComputedActivitySummary } from "@/lib/activity";
import { formatRelativeTime } from "@/lib/metrics";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { trackRepoClick } from "@/lib/track-client";

export interface LeaderboardEntry {
  login: string;
  name: string | null;
  avatarUrl: string | null;
  mergedPrs90d: number;
  openPrs90d: number;
  mergepulsePrs90d: number;
  currentStreakDays: number;
  longestStreakDays: number;
  activityScore: number;
  lastSyncedAt: number | null;
}

export interface ActivityContribution {
  id: string;
  repoFullName: string;
  prNumber: number;
  title: string;
  url: string;
  state: string;
  occurredAt: number;
  viaMergePulse: boolean;
}

export interface TrackedRepoItem {
  repoId: string;
  fullName: string;
  startedAt: number;
}

export interface ActivityMe {
  login: string;
  name: string;
  avatarUrl: string | null;
  lastSyncedAt: number | null;
  summary: ComputedActivitySummary;
  contributions: ActivityContribution[];
  trackedRepos: TrackedRepoItem[];
}

interface ActivityDashboardProps {
  initialAuthenticated: boolean;
  initialMe: ActivityMe | null;
  initialLeaderboard: LeaderboardEntry[];
}

export function ActivityDashboard({
  initialAuthenticated,
  initialMe,
  initialLeaderboard,
}: ActivityDashboardProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [me, setMe] = useState<ActivityMe | null>(initialMe);
  const [leaderboard, setLeaderboard] =
    useState<LeaderboardEntry[]>(initialLeaderboard);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  async function handleSync() {
    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/activity/sync", { method: "POST" });
      if (res.status === 401) {
        window.dispatchEvent(new CustomEvent("mergetank:open-auth"));
        setSyncError("Sign in with GitHub to sync your PR activity.");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data.error ?? "Failed to sync GitHub activity.");
        return;
      }

      // Reload full dashboard state (heatmap, PRs, tracked repos, leaderboard)
      const freshRes = await fetch("/api/activity", { cache: "no-store" });
      if (freshRes.ok) {
        const fresh = await freshRes.json();
        setAuthenticated(Boolean(fresh.authenticated));
        setLeaderboard(fresh.leaderboard ?? []);
        if (fresh.me) {
          setMe({
            login: fresh.me.login,
            name: fresh.me.name,
            avatarUrl: fresh.me.avatarUrl ?? null,
            lastSyncedAt: fresh.me.profile?.lastSyncedAt ?? null,
            summary: fresh.me.summary,
            contributions: fresh.me.contributions ?? [],
            trackedRepos: fresh.me.trackedRepos ?? [],
          });
        }
      }

      setSyncMessage(
        `Synced ${data.syncedPrs ?? 0} public PRs from GitHub.`
      );
    } catch {
      setSyncError("Network error while syncing GitHub activity.");
    } finally {
      setSyncing(false);
    }
  }

  const totalHeatmapPrs = me
    ? me.summary.heatmap.reduce((acc, day) => acc + day.count, 0)
    : 0;

  return (
    <div className="space-y-8">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1
            className="font-display text-3xl font-semibold tracking-tight sm:text-4xl"
            style={{ color: "var(--ink-primary)" }}
          >
            Activity & Leaderboard
          </h1>
          <p
            className="mt-2 text-base leading-relaxed"
            style={{ color: "var(--ink-secondary)" }}
          >
            Click through any repo on MergeTank to contribute, then sync your
            GitHub PRs to fill your green bar and climb the global activeness
            leaderboard.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/hall-of-fame"
            className="btn-press btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium"
          >
            <Trophy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Hall of Fame
          </Link>
          {authenticated ? (
            <button
              type="button"
              onClick={handleSync}
              disabled={syncing}
              className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`}
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {syncing ? "Syncing GitHub..." : "Sync my GitHub activity"}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("mergetank:open-auth"))
              }
              className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer"
            >
              <Github className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Sign in with GitHub
            </button>
          )}
        </div>
      </div>

      {syncMessage && (
        <div
          role="status"
          className="rounded-xl px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--semantic-good-bg)",
            color: "var(--semantic-good)",
            border: "1px solid var(--border-hairline)",
          }}
        >
          {syncMessage}
        </div>
      )}

      {syncError && (
        <div
          role="alert"
          className="rounded-xl px-4 py-3 text-sm font-medium"
          style={{
            backgroundColor: "var(--semantic-bad-bg)",
            color: "var(--semantic-bad)",
            border: "1px solid var(--border-hairline)",
          }}
        >
          {syncError}
        </div>
      )}

      {/* Personal Activity Section */}
      {authenticated && me ? (
        <section aria-label="Your contribution activity" className="space-y-6">
          {/* Balanced 3-panel top row: Activity Score + 16-week green contribution bar + 2x2 stats */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div
              className="flex flex-col justify-between p-5 sm:p-6 lg:col-span-4"
              style={{
                backgroundColor: "var(--accent-sun)",
                border: "1.5px solid var(--ink-on-accent)",
                borderRadius: "var(--radius-card)",
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {me.avatarUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={me.avatarUrl}
                      alt=""
                      className="h-7 w-7 rounded-full border"
                      style={{ borderColor: "var(--ink-on-accent)" }}
                    />
                  )}
                  <span
                    className="font-mono-num truncate text-sm font-semibold"
                    style={{ color: "var(--ink-on-accent)" }}
                  >
                    @{me.login}
                  </span>
                </div>
                <span
                  className="font-mono-num shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--ink-on-accent)",
                    color: "var(--accent-sun)",
                  }}
                >
                  Activity score
                </span>
              </div>

              <div className="mt-4 flex items-baseline gap-2">
                <span
                  className="font-display font-mono-num text-5xl font-semibold tracking-tight"
                  style={{ color: "var(--ink-on-accent)" }}
                >
                  {me.summary.activityScore}
                </span>
                <span
                  className="text-sm font-medium opacity-80"
                  style={{ color: "var(--ink-on-accent)" }}
                >
                  pts
                </span>
              </div>

              <p
                className="mt-3 text-xs font-medium leading-relaxed opacity-85"
                style={{ color: "var(--ink-on-accent)" }}
              >
                {me.lastSyncedAt
                  ? `Last synced ${formatRelativeTime(me.lastSyncedAt)}`
                  : "Click Sync my GitHub activity to import your recent public PRs."}
              </p>
            </div>

            <div className="lg:col-span-4">
              <ActivityHeatmap
                days={me.summary.heatmap}
                totalContributions={totalHeatmapPrs}
              />
            </div>

            <div className="grid grid-cols-2 gap-3 lg:col-span-4">
              <div className="surface-card flex flex-col justify-between p-4">
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Current streak
                </p>
                <p className="font-display font-mono-num mt-1.5 flex items-center gap-1.5 text-2xl font-semibold">
                  <Flame
                    className="h-5 w-5"
                    style={{
                      color:
                        me.summary.currentStreakDays > 0
                          ? "var(--semantic-good)"
                          : "var(--ink-muted)",
                    }}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {me.summary.currentStreakDays}d
                </p>
                <p
                  className="mt-1 text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Active days
                </p>
              </div>

              <div className="surface-card flex flex-col justify-between p-4">
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Longest streak
                </p>
                <p className="font-display font-mono-num mt-1.5 text-2xl font-semibold">
                  {me.summary.longestStreakDays}d
                </p>
                <p
                  className="mt-1 text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Last 16 weeks
                </p>
              </div>

              <div className="surface-card flex flex-col justify-between p-4">
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Merged PRs (90d)
                </p>
                <p className="font-display font-mono-num mt-1.5 text-2xl font-semibold">
                  {me.summary.mergedPrs90d}
                </p>
                <p
                  className="font-mono-num mt-1 text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {me.summary.openPrs90d} open
                </p>
              </div>

              <div className="surface-card flex flex-col justify-between p-4">
                <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Via MergeTank
                </p>
                <p
                  className="font-display font-mono-num mt-1.5 text-2xl font-semibold"
                  style={{ color: "var(--accent-violet-ink)" }}
                >
                  {me.summary.mergepulsePrs90d}
                </p>
                <p
                  className="mt-1 text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  +5 bonus pts each
                </p>
              </div>
            </div>
          </div>

          {/* Recent verified PRs + Tracked repos */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="surface-card p-5 sm:p-6 lg:col-span-7">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">
                  Verified recent PRs
                </h2>
                <span
                  className="font-mono-num text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {me.contributions.length} shown
                </span>
              </div>

              {me.contributions.length === 0 ? (
                <p
                  className="mt-4 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  No synced pull requests yet. Click{" "}
                  <strong style={{ color: "var(--ink-primary)" }}>
                    Sync my GitHub activity
                  </strong>{" "}
                  above to pull your last 16 weeks of public PRs from GitHub.
                </p>
              ) : (
                <ul
                  className="mt-4 divide-y"
                  style={{ borderColor: "var(--border-hairline)" }}
                >
                  {me.contributions.map((pr) => (
                    <li
                      key={pr.id}
                      className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0"
                      style={{ borderColor: "var(--border-hairline)" }}
                    >
                      <div className="min-w-0">
                        <a
                          href={pr.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-medium hover:underline"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          <GitPullRequest
                            className="h-4 w-4 shrink-0"
                            style={{
                              color:
                                pr.state === "MERGED"
                                  ? "var(--semantic-good)"
                                  : "var(--accent-violet-ink)",
                            }}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                          <span className="truncate">{pr.title}</span>
                          <ArrowUpRight
                            className="h-3.5 w-3.5 shrink-0"
                            style={{ color: "var(--ink-muted)" }}
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </a>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className="font-mono-num"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            {pr.repoFullName} #{pr.prNumber}
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 font-medium"
                            style={{
                              backgroundColor:
                                pr.state === "MERGED"
                                  ? "var(--semantic-good-bg)"
                                  : "var(--accent-violet-soft)",
                              color:
                                pr.state === "MERGED"
                                  ? "var(--semantic-good)"
                                  : "var(--accent-violet-ink)",
                            }}
                          >
                            {pr.state === "MERGED" ? "Merged" : "Open"}
                          </span>
                          {pr.viaMergePulse && (
                            <span
                              className="rounded-md px-2 py-0.5 font-medium"
                              style={{
                                backgroundColor: "var(--accent-lime-soft)",
                                color: "var(--ink-primary)",
                              }}
                            >
                              Via MergeTank
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className="font-mono-num shrink-0 text-xs"
                        style={{ color: "var(--ink-muted)" }}
                      >
                        {formatRelativeTime(pr.occurredAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="surface-card p-5 sm:p-6 lg:col-span-5">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="font-display text-lg font-semibold">
                  Tracked from MergeTank
                </h2>
                <Link
                  href="/#directory"
                  className="text-xs font-medium hover:underline"
                  style={{ color: "var(--accent-violet-ink)" }}
                >
                  Find repos
                </Link>
              </div>

              {me.trackedRepos.length === 0 ? (
                <p
                  className="mt-4 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  When you click a repository&apos;s GitHub or Good First Issues
                  link on MergeTank, it appears here automatically so your
                  future PRs earn the{" "}
                  <strong style={{ color: "var(--ink-primary)" }}>
                    Via MergeTank
                  </strong>{" "}
                  bonus.
                </p>
              ) : (
                <ul
                  className="mt-4 divide-y"
                  style={{ borderColor: "var(--border-hairline)" }}
                >
                  {me.trackedRepos.map((item) => {
                    const [owner, name] = item.fullName.split("/");
                    return (
                      <li
                        key={item.repoId}
                        className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        style={{ borderColor: "var(--border-hairline)" }}
                      >
                        <div className="min-w-0">
                          {owner && name ? (
                            <Link
                              href={`/repo/${owner}/${name}`}
                              className="font-display block truncate text-sm font-semibold hover:underline"
                              style={{ color: "var(--ink-primary)" }}
                            >
                              {item.fullName}
                            </Link>
                          ) : (
                            <span className="font-display block truncate text-sm font-semibold">
                              {item.fullName}
                            </span>
                          )}
                          <span
                            className="font-mono-num text-xs"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            Started {formatRelativeTime(item.startedAt)}
                          </span>
                        </div>

                        <a
                          href={`https://github.com/${item.fullName}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackRepoClick(item.fullName)}
                          className="btn-press btn-secondary inline-flex shrink-0 items-center gap-1 px-3 py-1.5 text-xs font-medium"
                        >
                          GitHub
                          <ArrowUpRight
                            className="h-3.5 w-3.5"
                            strokeWidth={1.5}
                            aria-hidden="true"
                          />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Sign in to track your activity"
          className="p-6 sm:p-7"
          style={{
            backgroundColor: "var(--bg-surface)",
            border: "1.5px solid var(--ink-primary)",
            borderRadius: "var(--radius-panel)",
            boxShadow: "4px 4px 0 var(--ink-primary)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="max-w-xl">
              <h2
                className="font-display text-xl font-semibold tracking-tight"
                style={{ color: "var(--ink-primary)" }}
              >
                Track your open-source streak
              </h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                Sign in with read-only GitHub OAuth to unlock your 16-week green
                contribution bar, automatic click attribution when you start
                contributing to MergeTank repos, and a spot on the global
                leaderboard below.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("mergetank:open-auth"))
              }
              className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium cursor-pointer"
            >
              <Github className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Connect GitHub
            </button>
          </div>
        </section>
      )}

      {/* Global Activeness Leaderboard */}
      <section aria-label="Global activeness leaderboard" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-8 w-8 items-center justify-center rounded-full"
              style={{
                backgroundColor: "var(--accent-violet-soft)",
                color: "var(--accent-violet-ink)",
              }}
              aria-hidden="true"
            >
              <Trophy className="h-4 w-4" strokeWidth={1.75} />
            </span>
            <h2
              className="font-display text-2xl font-semibold tracking-tight"
              style={{ color: "var(--ink-primary)" }}
            >
              Global activeness leaderboard
            </h2>
          </div>
          <p className="font-mono-num text-xs" style={{ color: "var(--ink-muted)" }}>
            Score = 10× merged + 5× via MergeTank + 2× open + 3× streak
          </p>
        </div>

        {leaderboard.length === 0 ? (
          <div className="surface-card p-8 text-center">
            <p
              className="font-display text-lg font-medium"
              style={{ color: "var(--ink-primary)" }}
            >
              Be the first on the leaderboard
            </p>
            <p
              className="mt-1 text-sm"
              style={{ color: "var(--ink-secondary)" }}
            >
              Sign in with GitHub and click Sync my GitHub activity to publish
              your verified 90-day contribution score.
            </p>
          </div>
        ) : (
          <div className="surface-card overflow-hidden">
            {/* Desktop table headers */}
            <div
              className="hidden grid-cols-12 items-center gap-4 border-b px-5 py-3 text-xs font-medium md:grid"
              style={{
                borderColor: "var(--border-hairline)",
                color: "var(--ink-muted)",
              }}
            >
              <div className="col-span-1">Rank</div>
              <div className="col-span-4">Contributor</div>
              <div className="col-span-2 text-right">Streak</div>
              <div className="col-span-2 text-right">Merged (90d)</div>
              <div className="col-span-1 text-right">Via MT</div>
              <div className="col-span-2 text-right">Score</div>
            </div>

            <ul
              className="divide-y"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              {leaderboard.map((row, index) => {
                const rank = index + 1;
                const isMe =
                  me && row.login.toLowerCase() === me.login.toLowerCase();
                return (
                  <li
                    key={row.login}
                    className="px-4 py-3.5 sm:px-5"
                    style={{
                      backgroundColor: isMe
                        ? "var(--accent-lime-soft)"
                        : "transparent",
                    }}
                  >
                    {/* Mobile row */}
                    <div className="flex items-center justify-between gap-3 md:hidden">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="font-mono-num w-6 text-sm font-semibold"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          #{rank}
                        </span>
                        {row.avatarUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.avatarUrl}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-full border"
                            style={{ borderColor: "var(--border-hairline)" }}
                          />
                        )}
                        <div className="min-w-0">
                          <a
                            href={`https://github.com/${row.login}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono-num block truncate text-sm font-semibold hover:underline"
                            style={{ color: "var(--ink-primary)" }}
                          >
                            @{row.login}
                          </a>
                          <span
                            className="font-mono-num flex items-center gap-2.5 text-xs"
                            style={{ color: "var(--ink-secondary)" }}
                          >
                            <span>{row.mergedPrs90d} merged</span>
                            <span>{row.currentStreakDays}d streak</span>
                          </span>
                        </div>
                      </div>

                      <span
                        className="font-mono-num inline-flex shrink-0 items-center rounded-lg px-2.5 py-1 text-sm font-semibold"
                        style={{
                          backgroundColor:
                            rank <= 3
                              ? "var(--accent-sun)"
                              : "var(--bg-subtle)",
                          color:
                            rank <= 3
                              ? "var(--ink-on-accent)"
                              : "var(--ink-primary)",
                          border: "1px solid var(--border-hairline)",
                        }}
                      >
                        {row.activityScore}
                      </span>
                    </div>

                    {/* Desktop row */}
                    <div className="hidden grid-cols-12 items-center gap-4 md:grid">
                      <div className="col-span-1">
                        <span
                          className="font-mono-num text-sm font-semibold"
                          style={{
                            color:
                              rank <= 3
                                ? "var(--ink-primary)"
                                : "var(--ink-muted)",
                          }}
                        >
                          #{rank}
                        </span>
                      </div>

                      <div className="col-span-4 flex items-center gap-3 min-w-0">
                        {row.avatarUrl && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={row.avatarUrl}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded-full border"
                            style={{ borderColor: "var(--border-hairline)" }}
                          />
                        )}
                        <div className="min-w-0">
                          <a
                            href={`https://github.com/${row.login}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-mono-num inline-flex items-center gap-1 truncate text-sm font-semibold hover:underline"
                            style={{ color: "var(--ink-primary)" }}
                          >
                            @{row.login}
                            <ArrowUpRight
                              className="h-3.5 w-3.5 shrink-0"
                              style={{ color: "var(--ink-muted)" }}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                          </a>
                          {row.name && row.name !== row.login && (
                            <p
                              className="truncate text-xs"
                              style={{ color: "var(--ink-muted)" }}
                            >
                              {row.name}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="col-span-2 text-right">
                        <span
                          className="font-mono-num inline-flex items-center gap-1 text-sm font-medium"
                          style={{
                            color:
                              row.currentStreakDays > 0
                                ? "var(--semantic-good)"
                                : "var(--ink-muted)",
                          }}
                        >
                          {row.currentStreakDays}d
                        </span>
                      </div>

                      <div className="col-span-2 text-right">
                        <span
                          className="font-mono-num text-sm font-medium"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          {row.mergedPrs90d}
                        </span>
                        {row.openPrs90d > 0 && (
                          <span
                            className="font-mono-num ml-1.5 text-xs"
                            style={{ color: "var(--ink-muted)" }}
                          >
                            +{row.openPrs90d} open
                          </span>
                        )}
                      </div>

                      <div className="col-span-1 text-right">
                        <span
                          className="font-mono-num text-sm font-medium"
                          style={{
                            color:
                              row.mergepulsePrs90d > 0
                                ? "var(--accent-violet-ink)"
                                : "var(--ink-muted)",
                          }}
                        >
                          {row.mergepulsePrs90d}
                        </span>
                      </div>

                      <div className="col-span-2 flex justify-end">
                        <span
                          className="font-mono-num inline-flex items-center rounded-lg px-3 py-1 text-sm font-semibold"
                          style={{
                            backgroundColor:
                              rank <= 3
                                ? "var(--accent-lime)"
                                : "var(--bg-subtle)",
                            color: "var(--ink-primary)",
                            border:
                              rank <= 3
                                ? "1px solid var(--ink-primary)"
                                : "1px solid var(--border-hairline)",
                          }}
                        >
                          {row.activityScore}
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
