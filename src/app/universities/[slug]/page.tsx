import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { Sparkline } from "@/components/Sparkline";
import { UniversityHubActions } from "@/components/UniversityHubActions";
import { getUniversityDetail } from "@/lib/universities";
import { getSession } from "@/lib/auth";
import {
  formatCompactNumber,
  formatMergeDuration,
  formatRelativeTime,
} from "@/lib/metrics";

export const dynamic = "force-dynamic";

export default async function UniversityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await getSession();
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mobile-safe-main flex-1">
          <AuthGate
            title="Sign in to explore this campus hub"
            description="Connect your GitHub account (read-only) to browse active student-maintained repositories and sync live campus PR velocity."
          />
        </main>
      </div>
    );
  }

  const { slug } = await params;
  const data = await getUniversityDetail(slug);
  if (!data) notFound();

  const { university, repos } = data;
  const isNirf = university.rankingCategory === "NIRF India";

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          href="/universities"
          className="inline-flex items-center gap-1.5 text-sm font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          All universities
        </Link>

        {/* Campus Header */}
        <div className="mt-6 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="font-mono-num rounded-full px-3 py-1 text-xs font-medium"
                style={
                  isNirf
                    ? {
                        backgroundColor: "var(--accent-lime)",
                        color: "var(--ink-primary)",
                        border: "1px solid var(--ink-primary)",
                      }
                    : {
                        backgroundColor: "var(--accent-violet-soft)",
                        color: "var(--accent-violet-ink)",
                      }
                }
              >
                {isNirf
                  ? `NIRF Engineering #${university.rankingPosition}`
                  : `Global CS/Eng #${university.rankingPosition}`}
              </span>
              <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                {university.country}
              </span>
              <span className="font-mono-num text-xs" style={{ color: "var(--ink-muted)" }}>
                {university.domain}
              </span>
            </div>

            <h1
              className="font-display mt-3 text-3xl font-semibold tracking-tight sm:text-5xl"
              style={{ color: "var(--ink-primary)" }}
            >
              {university.shortName}
            </h1>
            <p className="mt-1.5 text-base" style={{ color: "var(--ink-secondary)" }}>
              {university.name}
            </p>

            {university.githubOrgs.length > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  Tracked orgs:
                </span>
                {university.githubOrgs.map((org) => (
                  <a
                    key={org}
                    href={`https://github.com/${org}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1px solid var(--border-strong)",
                      color: "var(--ink-primary)",
                    }}
                  >
                    @{org}
                    <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                  </a>
                ))}
              </div>
            )}
          </div>

          <div
            className="flex items-center gap-6 rounded-2xl p-5"
            style={{
              backgroundColor: "var(--accent-lime)",
              border: "1.5px solid var(--ink-primary)",
            }}
          >
            <div>
              <p className="text-xs font-medium" style={{ color: "var(--ink-primary)" }}>
                Campus repos
              </p>
              <p className="font-display font-mono-num mt-1 text-3xl font-semibold">
                {university.repoCount}
              </p>
            </div>
            <div
              className="h-10 w-px"
              style={{ backgroundColor: "rgba(11,11,13,0.22)" }}
              aria-hidden="true"
            />
            <div>
              <p className="text-xs font-medium" style={{ color: "var(--ink-primary)" }}>
                Human PRs (30d)
              </p>
              <p className="font-display font-mono-num mt-1 text-3xl font-semibold">
                {formatCompactNumber(university.mergedPrs30d)}
              </p>
            </div>
          </div>
        </div>

        {/* Sync + Submit controls */}
        <div className="mt-8 space-y-3">
          <UniversityHubActions
            slug={university.slug}
            shortName={university.shortName}
          />
          <p className="text-xs" style={{ color: "var(--ink-secondary)" }}>
            Students at {university.shortName}: add GitHub topics{" "}
            <code className="font-mono-num font-semibold" style={{ color: "var(--ink-primary)" }}>
              mergepulse
            </code>{" "}
            and{" "}
            <code className="font-mono-num font-semibold" style={{ color: "var(--ink-primary)" }}>
              mergepulse-{university.slug}
            </code>{" "}
            to your repository to get queued for this campus hub automatically.
          </p>
        </div>

        {/* Campus Repository List */}
        <section className="mt-8" aria-label={`${university.shortName} repositories`}>
          {repos.length === 0 ? (
            <div className="surface-card p-10 text-center">
              <p className="font-display text-lg font-semibold">
                No {university.shortName} repositories synced yet
              </p>
              <p
                className="mx-auto mt-1.5 max-w-md text-sm"
                style={{ color: "var(--ink-secondary)" }}
              >
                Click Sync campus repos above (signed in with GitHub) to pull active student and club projects from {university.shortName}&apos;s GitHub orgs, or submit a repo directly.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {repos.map((repo) => (
                <article
                  key={repo.id}
                  className="surface-card surface-card-interactive p-5"
                >
                  <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
                    <div className="min-w-0 lg:col-span-5">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/repo/${repo.owner}/${repo.name}`}
                          className="font-display truncate text-base font-semibold hover:underline"
                          style={{ color: "var(--ink-primary)" }}
                        >
                          {repo.fullName}
                        </Link>
                        <a
                          href={repo.htmlUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${repo.fullName} on GitHub`}
                          className="shrink-0 p-1"
                          style={{ color: "var(--ink-muted)" }}
                        >
                          <ArrowUpRight className="h-4 w-4" strokeWidth={1.5} />
                        </a>
                      </div>
                      {repo.description && (
                        <p
                          className="mt-1 line-clamp-1 text-sm"
                          style={{ color: "var(--ink-secondary)" }}
                        >
                          {repo.description}
                        </p>
                      )}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2.5 text-xs">
                        {repo.primaryLanguage && (
                          <span
                            className="rounded-md px-2 py-0.5 font-medium"
                            style={{
                              backgroundColor: "var(--bg-subtle)",
                              color: "var(--ink-primary)",
                            }}
                          >
                            {repo.primaryLanguage}
                          </span>
                        )}
                        <span className="font-mono-num" style={{ color: "var(--ink-muted)" }}>
                          {formatCompactNumber(repo.stars)} stars
                        </span>
                        <span className="font-mono-num" style={{ color: "var(--ink-secondary)" }}>
                          Merged {formatRelativeTime(repo.lastPrMergedAt)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between lg:col-span-1 lg:justify-end">
                      <span className="text-xs lg:hidden" style={{ color: "var(--ink-muted)" }}>
                        Score
                      </span>
                      <span
                        className="font-mono-num inline-flex h-9 w-11 items-center justify-center rounded-lg border text-sm font-medium"
                        style={{
                          backgroundColor:
                            repo.velocityScore >= 60
                              ? "var(--accent-lime)"
                              : "var(--bg-subtle)",
                          borderColor: "var(--ink-primary)",
                          color: "var(--ink-primary)",
                        }}
                      >
                        {repo.velocityScore}
                      </span>
                    </div>

                    <div className="flex items-center justify-between lg:col-span-2 lg:block lg:text-right">
                      <span className="text-xs lg:hidden" style={{ color: "var(--ink-muted)" }}>
                        Human / external
                      </span>
                      <div>
                        <span className="font-mono-num text-sm font-medium">
                          {repo.mergedPrs30d}
                        </span>
                        <span
                          className="font-mono-num ml-2 text-xs"
                          style={{ color: "var(--accent-violet-ink)" }}
                        >
                          {repo.externalMergedPrs30d} ext
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between lg:col-span-1 lg:justify-end">
                      <span className="text-xs lg:hidden" style={{ color: "var(--ink-muted)" }}>
                        Median
                      </span>
                      <span className="font-mono-num text-sm font-medium">
                        {formatMergeDuration(repo.medianMergeHours)}
                      </span>
                    </div>

                    <div className="hidden lg:col-span-2 lg:flex lg:justify-end">
                      <Sparkline values={repo.sparkline} />
                    </div>

                    <div className="flex items-center justify-between lg:col-span-1 lg:justify-end">
                      <span className="text-xs lg:hidden" style={{ color: "var(--ink-muted)" }}>
                        Good first issues
                      </span>
                      {repo.goodFirstIssueCount > 0 ? (
                        <a
                          href={`${repo.htmlUrl}/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-num inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium"
                          style={{
                            backgroundColor: "var(--accent-lime-soft)",
                            color: "var(--ink-primary)",
                          }}
                        >
                          {repo.goodFirstIssueCount}
                          <ArrowUpRight className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="font-mono-num text-xs" style={{ color: "var(--ink-muted)" }}>
                          0
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
