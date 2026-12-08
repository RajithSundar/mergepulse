import Link from "next/link";
import { Suspense } from "react";
import { ArrowUpRight, GraduationCap } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { HeroSearch } from "@/components/HeroSearch";
import { DirectoryExplorer } from "@/components/DirectoryExplorer";
import { getIndexMeta, searchRepositories } from "@/lib/queries";
import { UNIVERSITY_CATALOG } from "@/lib/universities";
import {
  formatCompactNumber,
  formatMergeDuration,
  formatRelativeTime,
} from "@/lib/metrics";

export const revalidate = 60;

export default async function HomePage() {
  const [initialRepos, recentRepos, meta] = await Promise.all([
    searchRepositories({
      hideBotHeavy: true,
      sort: "velocity",
      page: 1,
      limit: 24,
    }),
    searchRepositories({
      hideBotHeavy: true,
      sort: "recently_merged",
      page: 1,
      limit: 3,
    }),
    getIndexMeta(),
  ]);

  const quickPresets = [
    {
      label: "Merged last 24h",
      href: "/?mergedWithinDays=1&sort=recently_merged#directory",
      tone: "lime" as const,
    },
    {
      label: "Most frequent",
      href: "/?sort=merged_30d#directory",
      tone: "violet" as const,
    },
    {
      label: "Fast (< 6h)",
      href: "/?maxMergeHours=6&sort=fastest_merge#directory",
      tone: "violet" as const,
    },
    {
      label: "Good first issues",
      href: "/?goodFirstIssuesOnly=true#directory",
      tone: "lime" as const,
    },
    { label: "Rust", href: "/?language=Rust#directory", tone: "lime" as const },
    {
      label: "TypeScript",
      href: "/?language=TypeScript#directory",
      tone: "violet" as const,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main flex-1">
        {/* Rebranded bold typographic hero + right-hand Campus card + live data strip */}
        <section className="mx-auto max-w-[1320px] px-4 pt-7 pb-6 sm:px-6 lg:px-8 lg:pt-8 lg:pb-8">
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <h1
                className="font-display text-4xl font-semibold leading-[1.01] tracking-[-0.045em] sm:text-5xl lg:text-[60px]"
                style={{ color: "var(--ink-primary)" }}
              >
                <span className="inline-flex items-center gap-3 sm:gap-4">
                  <span
                    className="inline-block h-[4px] w-10 shrink-0 sm:w-14"
                    style={{ backgroundColor: "var(--ink-primary)" }}
                    aria-hidden="true"
                  />
                  <span>Contribute where</span>
                </span>
                <span className="block">PRs actually merge</span>
              </h1>

              <p
                className="mt-3.5 max-w-xl text-base leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                Open-source GitHub repositories ranked by recent human merges, external acceptance rate, and median turnaround.
              </p>

              {/* Instant command-style search bar above the fold */}
              <HeroSearch />

              {/* Quick preset filters */}
              <div className="mt-3 flex flex-wrap gap-2">
                {quickPresets.map((preset) => (
                  <Link
                    key={preset.label}
                    href={preset.href}
                    className="btn-press inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--ink-primary)",
                      border: "1px solid var(--border-hairline)",
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          preset.tone === "lime"
                            ? "var(--accent-lime)"
                            : "var(--accent-violet)",
                        border: "1px solid var(--ink-primary)",
                      }}
                      aria-hidden="true"
                    />
                    {preset.label}
                  </Link>
                ))}
              </div>
            </div>

            {/* Right-hand Contribute by University card */}
            <aside
              aria-label="Contribute by university"
              className="flex flex-col justify-between p-5 lg:col-span-5"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1.5px solid var(--ink-primary)",
                borderRadius: "var(--radius-panel)",
                boxShadow: "4px 4px 0 var(--ink-primary)",
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full"
                      style={{
                        backgroundColor: "var(--accent-lime)",
                        border: "1.5px solid var(--ink-primary)",
                      }}
                      aria-hidden="true"
                    >
                      <GraduationCap className="h-4 w-4" strokeWidth={1.75} />
                    </span>
                    <h2
                      className="font-display text-lg font-semibold tracking-tight"
                      style={{ color: "var(--ink-primary)" }}
                    >
                      Contribute by university
                    </h2>
                  </div>
                  <span
                    className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: "var(--accent-violet-soft)",
                      color: "var(--accent-violet-ink)",
                    }}
                  >
                    {UNIVERSITY_CATALOG.length} campuses
                  </span>
                </div>

                <p
                  className="mt-2.5 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Ship PRs to active repos maintained by students, clubs, and labs from top NIRF India and global universities.
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {[
                    { slug: "iit-madras", label: "IIT Madras", tag: "NIRF" },
                    { slug: "iit-delhi", label: "IIT Delhi", tag: "NIRF" },
                    { slug: "iit-bombay", label: "IIT Bombay", tag: "NIRF" },
                    { slug: "mit", label: "MIT", tag: "Global" },
                    { slug: "uc-berkeley", label: "UC Berkeley", tag: "Global" },
                    { slug: "waterloo", label: "Waterloo", tag: "Global" },
                  ].map((u) => (
                    <Link
                      key={u.slug}
                      href={`/universities/${u.slug}`}
                      className="btn-press inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium"
                      style={{
                        backgroundColor: "var(--bg-canvas)",
                        color: "var(--ink-primary)",
                        border: "1px solid var(--border-strong)",
                      }}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{
                          backgroundColor:
                            u.tag === "NIRF"
                              ? "var(--accent-lime)"
                              : "var(--accent-violet)",
                          border: "1px solid var(--ink-primary)",
                        }}
                        aria-hidden="true"
                      />
                      {u.label}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 pt-1">
                <span className="text-xs" style={{ color: "var(--ink-muted)" }}>
                  NIRF Engineering + Global CS rankings
                </span>
                <Link
                  href="/universities"
                  className="btn-press btn-primary shrink-0 px-4 py-2 text-xs font-medium"
                >
                  Browse all
                </Link>
              </div>
            </aside>
          </div>

          {/* Real live data strip replacing static illustration */}
          <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Acid-lime live index summary card */}
            <div
              className="flex flex-col justify-between p-5 lg:col-span-4"
              style={{
                backgroundColor: "var(--accent-lime)",
                border: "1.5px solid var(--ink-primary)",
                borderRadius: "var(--radius-panel)",
              }}
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p
                    className="text-xs font-medium"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    Human PRs merged (30d)
                  </p>
                  <p
                    className="font-display font-mono-num mt-1 text-4xl font-semibold tracking-tight sm:text-5xl"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    {formatCompactNumber(meta.totalMerged30d)}
                  </p>
                </div>
                <span
                  className="font-mono-num rounded-full px-2.5 py-1 text-xs font-medium"
                  style={{
                    backgroundColor: "var(--ink-primary)",
                    color: "var(--bg-surface)",
                  }}
                >
                  {meta.totalRepos} repos
                </span>
              </div>

              <div
                className="mt-6 flex items-center justify-between border-t pt-4 text-xs"
                style={{
                  borderColor: "rgba(11, 11, 13, 0.2)",
                  color: "var(--ink-primary)",
                }}
              >
                <span className="font-mono-num font-medium">
                  {formatCompactNumber(meta.totalExternalMerged30d)} external PRs
                </span>
                <span>Bots excluded</span>
              </div>
            </div>

            {/* Electric-violet framed live "Just merged" panel */}
            <div
              className="p-5 sm:p-6 lg:col-span-8"
              style={{
                backgroundColor: "var(--accent-violet)",
                border: "1.5px solid var(--ink-primary)",
                borderRadius: "var(--radius-panel)",
              }}
            >
              <div className="flex items-center justify-between gap-4">
                <p
                  className="font-display text-sm font-semibold"
                  style={{ color: "var(--ink-primary)" }}
                >
                  Merging right now
                </p>
                <Link
                  href="/?mergedWithinDays=1&sort=recently_merged#directory"
                  className="text-xs font-medium underline-offset-4 hover:underline"
                  style={{ color: "var(--ink-primary)" }}
                >
                  View all recent
                </Link>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {recentRepos.items.map((repo) => (
                  <Link
                    key={repo.id}
                    href={`/repo/${repo.owner}/${repo.name}`}
                    className="btn-press flex flex-col justify-between p-4"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      border: "1.5px solid var(--ink-primary)",
                      borderRadius: "var(--radius-card)",
                      boxShadow: "3px 3px 0 var(--ink-primary)",
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="font-display truncate text-sm font-semibold"
                        style={{ color: "var(--ink-primary)" }}
                      >
                        {repo.fullName}
                      </span>
                      <ArrowUpRight
                        className="h-4 w-4 shrink-0"
                        style={{ color: "var(--ink-muted)" }}
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                    </div>

                    <div className="mt-3 flex items-baseline justify-between gap-2">
                      <span
                        className="font-mono-num text-xs font-medium"
                        style={{ color: "var(--accent-violet-ink)" }}
                      >
                        {formatRelativeTime(repo.lastPrMergedAt)}
                      </span>
                      <span
                        className="font-mono-num text-xs"
                        style={{ color: "var(--ink-secondary)" }}
                      >
                        {repo.mergedPrs30d} PRs ({formatMergeDuration(repo.medianMergeHours)})
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Directory */}
        <Suspense
          fallback={
            <div className="mx-auto max-w-[1320px] px-6 py-12 lg:px-8">
              <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
                Loading repository index
              </p>
            </div>
          }
        >
          <DirectoryExplorer
            initialItems={initialRepos.items}
            initialTotal={initialRepos.total}
            languages={meta.languages}
            topics={meta.topics}
          />
        </Suspense>
      </main>

      <footer
        className="border-t py-8"
        style={{
          borderColor: "var(--border-hairline)",
          backgroundColor: "var(--bg-canvas)",
        }}
      >
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-4 px-6 text-sm lg:px-8">
          <span
            className="font-display font-medium"
            style={{ color: "var(--ink-primary)" }}
          >
            MergeTank
          </span>
          <div
            className="flex flex-wrap items-center gap-5"
            style={{ color: "var(--ink-secondary)" }}
          >
            <Link href="/universities" className="hover:underline">
              Universities
            </Link>
            <Link href="/activity" className="hover:underline">
              Activity
            </Link>
            <Link href="/hall-of-fame" className="hover:underline">
              Hall of Fame
            </Link>
            <Link href="/methodology" className="hover:underline">
              Methodology
            </Link>
            <Link href="/privacy" className="hover:underline">
              Privacy
            </Link>
            <Link href="/terms" className="hover:underline">
              Terms
            </Link>
            <span
              className="font-mono-num text-xs"
              style={{ color: "var(--ink-muted)" }}
            >
              Data: GH Archive + GitHub GraphQL
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
