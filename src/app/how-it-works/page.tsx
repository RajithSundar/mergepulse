import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Flame,
  GitCompareArrows,
  GraduationCap,
  Layers,
  ShieldCheck,
  Trophy,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { SignInTriggerButton } from "@/components/SignInTriggerButton";

export const metadata: Metadata = {
  title: "How MergeTank Works",
  description:
    "Learn how MergeTank stratifies open-source GitHub repositories by real human PR velocity, matches you with similar repos, and tracks your contribution streak.",
};

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main flex-1">
        {/* Sunlit underwater header banner */}
        <section
          className="relative overflow-hidden border-b py-12 sm:py-16"
          style={{
            borderColor: "var(--border-hairline)",
            backgroundImage: "url('/tank/backdrop-water.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(180deg, rgba(7, 26, 41, 0.78) 0%, rgba(7, 26, 41, 0.92) 100%)",
            }}
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-[1040px] px-4 sm:px-6 lg:px-8">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium"
              style={{ color: "var(--ink-secondary)" }}
            >
              <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
              Back to the tank
            </Link>

            <h1
              className="font-display mt-5 text-4xl font-semibold tracking-tight sm:text-5xl"
              style={{ color: "var(--ink-primary)" }}
            >
              How MergeTank works
            </h1>
            <p
              className="mt-3 max-w-2xl text-base leading-relaxed sm:text-lg"
              style={{ color: "var(--ink-secondary)" }}
            >
              Most open-source directories rank repositories by star count, even
              when maintainers stopped merging outside PRs months ago. MergeTank
              turns live GitHub merge velocity into a stratified underwater tank
              so you always contribute where code actually lands.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <SignInTriggerButton label="Sign in with GitHub to dive in" />
              <Link
                href="/methodology"
                className="btn-press btn-secondary px-5 py-2.5 text-sm font-medium"
              >
                Read scoring formula
              </Link>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-[1040px] space-y-10 px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
          {/* 1. The Tank Depth Model */}
          <section className="surface-card p-6 sm:p-8">
            <div className="flex items-center gap-3">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--accent-sun-soft)",
                  color: "var(--accent-sun)",
                }}
                aria-hidden="true"
              >
                <Layers className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h2 className="font-display text-2xl font-semibold">
                1. The tank depth model
              </h2>
            </div>

            <p
              className="mt-3 text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--ink-secondary)" }}
            >
              Every repository in MergeTank is scored from 0 to 100 using hourly
              GH Archive streams + GitHub GraphQL verification (bots like
              Dependabot and Renovate are excluded). Their depth in the tank
              reflects real contributor momentum:
            </p>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div
                className="p-4"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  border: "1px solid var(--border-strong)",
                  borderRadius: "var(--radius-control)",
                }}
              >
                <span
                  className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-sun)",
                    color: "var(--ink-on-accent)",
                  }}
                >
                  0m · Sunlit Surface
                </span>
                <p className="font-display mt-3 text-base font-semibold">
                  Highest merge velocity
                </p>
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Repos merging external human PRs every day with fast median
                  turnaround and high acceptance rates.
                </p>
              </div>

              <div
                className="p-4"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  border: "1px solid var(--border-hairline)",
                  borderRadius: "var(--radius-control)",
                }}
              >
                <span
                  className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-cyan-soft)",
                    color: "var(--accent-cyan)",
                  }}
                >
                  20m · Mid-Current
                </span>
                <p className="font-display mt-3 text-base font-semibold">
                  Steady active projects
                </p>
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Healthy repositories actively reviewing outside pull requests
                  and welcoming new contributors.
                </p>
              </div>

              <div
                className="p-4"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  border: "1px solid var(--border-hairline)",
                  borderRadius: "var(--radius-control)",
                }}
              >
                <span
                  className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--accent-coral-soft)",
                    color: "var(--accent-coral)",
                  }}
                >
                  45m · Reef Floor
                </span>
                <p className="font-display mt-3 text-base font-semibold">
                  Rising &amp; niche repos
                </p>
                <p
                  className="mt-1 text-xs leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Smaller or newer projects where your first PR makes an
                  outsized impact.
                </p>
              </div>
            </div>
          </section>

          {/* 2. What unlocks after sign-in */}
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="surface-card p-6">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--accent-cyan-soft)",
                  color: "var(--accent-cyan)",
                }}
                aria-hidden="true"
              >
                <GitCompareArrows className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h2 className="font-display mt-4 text-xl font-semibold">
                2. Find similar repos to yours
              </h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                Select any of your own public GitHub repositories and MergeTank
                matches it against active, PR-merging repos that share your
                language, topics, and problem space — so you can collaborate
                with like-minded developers building in your exact niche.
              </p>
            </div>

            <div className="surface-card p-6">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--accent-sun-soft)",
                  color: "var(--accent-sun)",
                }}
                aria-hidden="true"
              >
                <Flame className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h2 className="font-display mt-4 text-xl font-semibold">
                3. Green contribution bar &amp; leaderboard
              </h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                When you click through to a repository from MergeTank and open
                or merge a PR, hit Sync on the Activity tab. Your 16-week green
                bar lights up, your PR earns the{" "}
                <strong style={{ color: "var(--ink-primary)" }}>
                  Via MergeTank
                </strong>{" "}
                bonus, and your score rises on the global leaderboard.
              </p>
            </div>

            <div className="surface-card p-6">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--accent-coral-soft)",
                  color: "var(--accent-coral)",
                }}
                aria-hidden="true"
              >
                <Trophy className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h2 className="font-display mt-4 text-xl font-semibold">
                4. The Founding Ten Hall of Fame
              </h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                The first 10 developers who click a repository on MergeTank and
                ship a verified pull request to it are permanently etched into
                The Founding Ten Hall of Fame with a clickable PR proof plaque.
              </p>
            </div>

            <div className="surface-card p-6">
              <span
                className="inline-flex h-10 w-10 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--accent-cyan-soft)",
                  color: "var(--accent-cyan)",
                }}
                aria-hidden="true"
              >
                <GraduationCap className="h-5 w-5" strokeWidth={1.75} />
              </span>
              <h2 className="font-display mt-4 text-xl font-semibold">
                5. Campus open-source hubs
              </h2>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                Browse 38+ NIRF India engineering institutes and global CS
                universities, or tag any student repository with GitHub topics{" "}
                <code className="font-mono-num">mergetank</code> and{" "}
                <code className="font-mono-num">mergetank-&lt;slug&gt;</code> to
                get listed.
              </p>
            </div>
          </section>

          {/* 3. Read-only OAuth & Privacy reassurance */}
          <section
            className="surface-card flex flex-wrap items-center justify-between gap-6 p-6 sm:p-8"
            style={{ borderColor: "var(--border-strong)" }}
          >
            <div className="max-w-xl">
              <div className="flex items-center gap-2.5">
                <ShieldCheck
                  className="h-5 w-5"
                  style={{ color: "var(--semantic-good)" }}
                  strokeWidth={2}
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-semibold">
                  Strictly read-only GitHub sign-in
                </h2>
              </div>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                MergeTank requests only{" "}
                <code className="font-mono-num">read:user</code> scope. We never
                write to your repositories, never access private code, never
                store OAuth tokens in our database, and revoke your GitHub grant
                immediately when you sign out.
              </p>
            </div>

            <SignInTriggerButton label="Sign in with GitHub" />
          </section>
        </div>
      </main>
    </div>
  );
}
