import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { PipelineIllustration } from "@/components/PipelineIllustration";

export default function MethodologyPage() {
  const weights = [
    {
      factor: "External merge volume (35%)",
      detail:
        "Log-scaled count of merged PRs authored by external contributors (FIRST_TIME_CONTRIBUTOR, CONTRIBUTOR, NONE) over the last 30 days.",
    },
    {
      factor: "External merge rate (25%)",
      detail:
        "Ratio of merged to total closed external PRs, smoothed with a small Bayesian prior so a 1/1 repo does not outrank a 45/50 repo.",
    },
    {
      factor: "Median turnaround speed (20%)",
      detail:
        "Full credit when median human time-to-merge is 4 hours or less, decaying smoothly toward 7 days.",
    },
    {
      factor: "Community breadth and cadence (10%)",
      detail:
        "Distinct external authors plus total human PR throughput over 30 days.",
    },
    {
      factor: "Onboarding readiness (10%)",
      detail:
        "Open good first issue tickets, help wanted labels, and a CONTRIBUTING.md guide.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[920px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>

        <h1
          className="font-display mt-6 text-4xl font-semibold tracking-tight"
          style={{ color: "var(--ink-primary)" }}
        >
          How MergePulse scores repositories
        </h1>
        <p className="mt-3 text-base leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
          Star counts and recent commits often mislead contributors. A repository can have thousands of stars while ignoring external pull requests, or merge dozens of Dependabot PRs every week with zero human review.
        </p>

        <section className="mt-10 space-y-4">
          <h2 className="font-display text-2xl font-semibold">
            Two-stage hybrid pipeline
          </h2>
          <PipelineIllustration />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="surface-card p-5">
              <h3 className="font-display text-base font-semibold">
                Stage 1: GH Archive discovery
              </h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Streams hourly gzipped event dumps from data.gharchive.org, isolates human PullRequestEvent close/merge activity, and identifies globally active candidate repositories.
              </p>
            </div>
            <div className="surface-card p-5">
              <h3 className="font-display text-base font-semibold">
                Stage 2: GitHub GraphQL enrichment
              </h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                Queries batched repository nodes for authoritative PR merge timestamps, author types, author associations, languages, topics, and open newcomer issues.
              </p>
            </div>
          </div>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-2xl font-semibold">
            Velocity score breakdown
          </h2>
          <div className="surface-card mt-4 divide-y" style={{ borderColor: "var(--border-hairline)" }}>
            {weights.map((w) => (
              <div
                key={w.factor}
                className="p-5"
                style={{ borderColor: "var(--border-hairline)" }}
              >
                <h3 className="font-display text-base font-semibold">{w.factor}</h3>
                <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
                  {w.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-10">
          <h2 className="font-display text-2xl font-semibold">
            Bot filtering
          </h2>
          <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
            Pull requests authored by GitHub Bot accounts, logins ending in [bot] or -bot, and automated dependency tools (Dependabot, Renovate, Mergify, release-please, pre-commit-ci) are excluded from merge counts and turnaround times. Repositories where bots account for more than 60% of PRs receive a proportional score penalty.
          </p>
        </section>
      </main>
    </div>
  );
}
