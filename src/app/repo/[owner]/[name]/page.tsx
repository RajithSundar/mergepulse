import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, GitPullRequest } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { TrackedRepoActions } from "@/components/TrackedRepoActions";
import { BookmarkButton } from "@/components/BookmarkButton";
import { getRepositoryDetail } from "@/lib/queries";
import { listBookmarkedRepoIds } from "@/lib/bookmarks";
import { getSession } from "@/lib/auth";
import {
  computeVelocityBreakdown,
  formatCompactNumber,
  formatMergeDuration,
} from "@/lib/metrics";

export const dynamic = "force-dynamic";

function associationLabel(assoc: string): string {
  switch (assoc) {
    case "FIRST_TIME_CONTRIBUTOR":
      return "First-time contributor";
    case "CONTRIBUTOR":
      return "External contributor";
    case "NONE":
      return "Outside contributor";
    default:
      return assoc.toLowerCase().replaceAll("_", " ");
  }
}

export default async function RepoDetailPage({
  params,
}: {
  params: Promise<{ owner: string; name: string }>;
}) {
  const session = await getSession();
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mobile-safe-main flex-1">
          <AuthGate
            title="Sign in to inspect repository velocity"
            description="Connect with GitHub (read-only) to inspect 30-day PR merge cadences, external acceptance rates, recent merged PRs, and good first issues."
          />
        </main>
      </div>
    );
  }

  const { owner, name } = await params;
  const [repo, bookmarkedIds] = await Promise.all([
    getRepositoryDetail(owner, name),
    listBookmarkedRepoIds(session.login),
  ]);
  if (!repo) notFound();

  const maxDaily = Math.max(
    1,
    ...repo.dailyActivity.map((d) => d.humanMergedCount)
  );
  const activeMergeDays30d = repo.dailyActivity.filter(
    (d) => d.humanMergedCount > 0
  ).length;
  const daysSinceLastMerge = repo.lastPrMergedAt
    ? Math.max(0, (Date.now() - repo.lastPrMergedAt) / 86_400_000)
    : 30;
  const breakdown = computeVelocityBreakdown({
    mergedPrs30d: repo.mergedPrs30d,
    externalMergedPrs30d: repo.externalMergedPrs30d,
    externalClosedPrs30d: repo.externalClosedPrs30d,
    medianMergeHours: repo.medianMergeHours,
    uniqueExternalContributors30d: repo.uniqueExternalContributors30d,
    botPrRatio: repo.botPrRatio,
    goodFirstIssueCount: repo.goodFirstIssueCount,
    helpWantedCount: repo.helpWantedCount,
    hasContributingGuide: repo.hasContributingGuide,
    isArchived: repo.isArchived,
    daysSinceLastMerge,
    activeMergeDays30d,
  });
  const breakdownRows = [
    {
      label: "External acceptance rate",
      points: breakdown.externalAcceptance.points,
      max: breakdown.externalAcceptance.max,
      color: "var(--accent-sun-hi)",
    },
    {
      label: "External merge volume",
      points: breakdown.externalVolume.points,
      max: breakdown.externalVolume.max,
      color: "var(--accent-cyan)",
    },
    {
      label: "Recency & freshness",
      points: breakdown.freshness.points,
      max: breakdown.freshness.max,
      color: "var(--accent-gold)",
    },
    {
      label: "Cadence consistency",
      points: breakdown.cadenceConsistency.points,
      max: breakdown.cadenceConsistency.max,
      color: "var(--accent-coral)",
    },
    {
      label: "Merge turnaround speed",
      points: breakdown.mergeSpeed.points,
      max: breakdown.mergeSpeed.max,
      color: "var(--accent-violet-ink)",
    },
    {
      label: "Breadth & onboarding",
      points: breakdown.breadthAndOnboarding.points,
      max: breakdown.breadthAndOnboarding.max,
      color: "var(--ink-muted)",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          href="/#directory"
          className="inline-flex items-center gap-1.5 text-sm font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Back to directory
        </Link>

        {/* Header */}
        <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-2xl min-w-0">
            <h1
              className="font-display text-3xl font-semibold tracking-tight sm:text-4xl"
              style={{ color: "var(--ink-primary)" }}
            >
              {repo.fullName}
            </h1>
            {repo.description && (
              <p
                className="mt-2 text-base leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                {repo.description}
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
              {repo.primaryLanguage && (
                <span
                  className="rounded-md px-2.5 py-1 font-medium"
                  style={{
                    backgroundColor: "var(--bg-subtle)",
                    color: "var(--ink-primary)",
                  }}
                >
                  {repo.primaryLanguage}
                </span>
              )}
              {repo.license && (
                <span
                  className="rounded-md px-2.5 py-1"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-hairline)",
                    color: "var(--ink-secondary)",
                  }}
                >
                  {repo.license}
                </span>
              )}
              <span
                className="font-mono-num px-1.5"
                style={{ color: "var(--ink-muted)" }}
              >
                {formatCompactNumber(repo.stars)} stars
              </span>
              {repo.topics.slice(0, 6).map((t) => (
                <Link
                  key={t}
                  href={`/?topic=${encodeURIComponent(t)}#directory`}
                  className="rounded-md px-2.5 py-1"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "1px solid var(--border-hairline)",
                    color: "var(--ink-secondary)",
                  }}
                >
                  {t}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <BookmarkButton
              repoId={repo.id}
              initialSaved={bookmarkedIds.includes(repo.id)}
            />
            <TrackedRepoActions
              fullName={repo.fullName}
              htmlUrl={repo.htmlUrl}
              goodFirstIssueCount={repo.goodFirstIssueCount}
            />
          </div>
        </div>

        {/* Hierarchical metric layout: lead Velocity Score + compact secondary stats */}
        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div
            className="p-6 lg:col-span-4"
            style={{
              backgroundColor: "var(--accent-sun)",
              border: "1.5px solid var(--ink-on-accent)",
              borderRadius: "var(--radius-card)",
            }}
          >
            <p className="text-sm font-semibold" style={{ color: "var(--ink-on-accent)" }}>
              Velocity score
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span
                className="font-display font-mono-num text-5xl font-semibold tracking-tight"
                style={{ color: "var(--ink-on-accent)" }}
              >
                {repo.velocityScore}
              </span>
              <span className="font-mono-num text-base opacity-80" style={{ color: "var(--ink-on-accent)" }}>
                / 100
              </span>
            </div>
            <p className="mt-3 text-xs font-medium leading-relaxed" style={{ color: "var(--ink-on-accent)" }}>
              {repo.externalMergedPrs30d} external PRs merged out of {repo.mergedPrs30d} human PRs in 30 days
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:col-span-8">
            <div className="surface-card p-5">
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Median merge
              </p>
              <p className="font-display font-mono-num mt-2 text-2xl font-semibold">
                {formatMergeDuration(repo.medianMergeHours)}
              </p>
              <p className="font-mono-num mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                P90 {formatMergeDuration(repo.p90MergeHours)}
              </p>
            </div>

            <div className="surface-card p-5">
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                External merge rate
              </p>
              <p className="font-display font-mono-num mt-2 text-2xl font-semibold">
                {Math.round(repo.externalMergeRate * 100)}%
              </p>
              <p className="font-mono-num mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                {repo.externalClosedPrs30d} closed unmerged
              </p>
            </div>

            <div className="surface-card p-5">
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                External authors
              </p>
              <p className="font-display font-mono-num mt-2 text-2xl font-semibold">
                {repo.uniqueExternalContributors30d}
              </p>
              <p className="mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                Distinct in 30d
              </p>
            </div>

            <div className="surface-card p-5">
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Bot PR share
              </p>
              <p className="font-display font-mono-num mt-2 text-2xl font-semibold">
                {Math.round(repo.botPrRatio * 100)}%
              </p>
              <p className="mt-1 text-xs" style={{ color: "var(--ink-muted)" }}>
                Excluded from score
              </p>
            </div>
          </div>
        </div>

        {/* Transparent ML v2 Velocity Score Breakdown */}
        <section
          aria-label="Velocity score breakdown"
          className="surface-card mt-5 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2
                className="font-display text-base font-semibold sm:text-lg"
                style={{ color: "var(--ink-primary)" }}
              >
                How this score is calculated
              </h2>
              <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
                Calibrated on 12,468 active repositories (monotonic ML v2 ·{" "}
                {activeMergeDays30d} active merge days in 30d)
              </p>
            </div>
            <span
              className="font-mono-num text-xs font-semibold"
              style={{ color: "var(--accent-sun-hi)" }}
            >
              Total {breakdown.total} / 100
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {breakdownRows.map((row) => {
              const pct = Math.min(100, Math.round((row.points / row.max) * 100));
              return (
                <div
                  key={row.label}
                  className="p-3"
                  style={{
                    backgroundColor: "var(--bg-inset)",
                    border: "2px solid var(--ink-outline)",
                  }}
                >
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span style={{ color: "var(--ink-secondary)" }}>
                      {row.label}
                    </span>
                    <span
                      className="font-mono-num font-bold"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      {row.points} / {row.max}
                    </span>
                  </div>
                  <div
                    className="mt-2 h-2 w-full overflow-hidden"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      border: "1px solid var(--ink-outline)",
                    }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: row.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 30-day Daily Merged PRs chart + Recently Merged External PRs */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="surface-card p-6 lg:col-span-5">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-display text-lg font-semibold">
                Merged PRs over 30 days
              </h2>
              <div className="flex items-center gap-3 text-xs">
                <span style={{ color: "var(--ink-primary)" }}>Total human</span>
                <span style={{ color: "var(--accent-violet-ink)" }}>External</span>
              </div>
            </div>

            <div className="mt-6 flex h-44 items-end gap-1.5">
              {repo.dailyActivity.map((day) => {
                const totalPct = Math.round((day.humanMergedCount / maxDaily) * 100);
                const extPct = Math.round((day.externalMergedCount / maxDaily) * 100);
                return (
                  <div
                    key={day.date}
                    className="relative flex h-full flex-1 items-end"
                    title={`${day.date}: ${day.humanMergedCount} human (${day.externalMergedCount} external)`}
                  >
                    <div
                      className="w-full rounded-t-sm"
                      style={{
                        height: `${day.humanMergedCount === 0 ? 2 : Math.max(6, totalPct)}%`,
                        backgroundColor:
                          day.humanMergedCount === 0
                            ? "var(--bg-subtle)"
                            : "var(--ink-primary)",
                      }}
                    />
                    {day.externalMergedCount > 0 && (
                      <div
                        className="absolute bottom-0 left-0 right-0 rounded-t-sm"
                        style={{
                          height: `${Math.max(4, extPct)}%`,
                          backgroundColor: "var(--accent-violet)",
                        }}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            <div
              className="mt-2 flex justify-between border-t pt-2 font-mono-num text-xs"
              style={{
                borderColor: "var(--border-hairline)",
                color: "var(--ink-muted)",
              }}
            >
              <span>{repo.dailyActivity[0]?.date ?? ""}</span>
              <span>{repo.dailyActivity[repo.dailyActivity.length - 1]?.date ?? ""}</span>
            </div>
          </div>

          {/* Recently merged external PRs */}
          <div className="surface-card p-6 lg:col-span-7">
            <h2 className="font-display text-lg font-semibold">
              Recent merged external PRs
            </h2>

            {repo.prSamples.length === 0 ? (
              <p className="mt-4 text-sm" style={{ color: "var(--ink-secondary)" }}>
                No external merged PRs recorded in the last 30 days.
              </p>
            ) : (
              <ul className="mt-4 divide-y" style={{ borderColor: "var(--border-hairline)" }}>
                {repo.prSamples.map((pr) => (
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
                          style={{ color: "var(--accent-violet-ink)" }}
                          strokeWidth={1.5}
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
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                        <span className="font-mono-num" style={{ color: "var(--ink-muted)" }}>
                          #{pr.number} by {pr.authorLogin}
                        </span>
                        <span
                          className="rounded-md px-2 py-0.5"
                          style={{
                            backgroundColor: "var(--bg-subtle)",
                            color: "var(--ink-secondary)",
                          }}
                        >
                          {associationLabel(pr.authorAssociation)}
                        </span>
                      </div>
                    </div>

                    <span
                      className="font-mono-num shrink-0 text-xs font-medium"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {formatMergeDuration(pr.mergeHours)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
