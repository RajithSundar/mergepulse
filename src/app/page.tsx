import Link from "next/link";
import { Suspense } from "react";
import { Compass, Flame, GitCompareArrows, GraduationCap, Trophy } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { LivingTankHero } from "@/components/LivingTankHero";
import { DirectoryExplorer } from "@/components/DirectoryExplorer";
import { SignInTriggerButton } from "@/components/SignInTriggerButton";
import { PixelScrollSection } from "@/components/PixelScrollSection";
import { MascotGuide } from "@/components/MascotGuide";
import { getIndexMeta, searchRepositories } from "@/lib/queries";
import { getSession } from "@/lib/auth";
import { formatCompactNumber } from "@/lib/metrics";
import { getPersonalizedTankRepos } from "@/lib/personalization";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [session, initialRepos, meta] = await Promise.all([
    getSession(),
    searchRepositories({
      hideBotHeavy: true,
      sort: "velocity",
      page: 1,
      limit: 24,
    }),
    getIndexMeta(),
  ]);

  const authenticated = Boolean(session);

  let personalizedRepos: Awaited<
    ReturnType<typeof getPersonalizedTankRepos>
  >["repos"] = [];
  let learnedStackLabels: string[] = [];

  if (session) {
    try {
      const personalized = await getPersonalizedTankRepos(
        session.login,
        session.token,
        12
      );
      personalizedRepos = personalized.repos;
      if (personalized.profile) {
        const topLangs = Object.keys(personalized.profile.languages).slice(0, 2);
        const topDeps = personalized.profile.dependencies
          .map((d) => d.slice(d.indexOf(":") + 1))
          .filter((d) => !d.startsWith("@types/") && d.length <= 18)
          .slice(0, 3);
        learnedStackLabels = [...topLangs, ...topDeps].slice(0, 4);
      }
    } catch {
      // Never block home page render if personalization fails
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main flex-1">
        {/* Living underwater MergeTank hero */}
        <LivingTankHero
          repos={initialRepos.items}
          personalizedRepos={personalizedRepos}
          learnedStackLabels={learnedStackLabels}
          userLogin={session?.login ?? null}
          authenticated={authenticated}
          totalRepos={meta.totalRepos}
          totalMerged30d={meta.totalMerged30d}
        />

        {authenticated ? (
          /* Signed-in members unlock the full filterable directory */
          <Suspense
            fallback={
              <div className="mx-auto max-w-[1320px] px-6 py-12 lg:px-8">
                <p className="text-sm" style={{ color: "var(--ink-muted)" }}>
                  Loading repository tank index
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
        ) : (
          /* Signed-out visitors see what unlocks after GitHub login with GSAP scroll choreography */
          <div data-tour="unlock-section">
          <PixelScrollSection
            ariaLabel="Unlock the full tank"
            className="mx-auto max-w-[1320px] px-4 py-12 sm:px-6 lg:px-8 lg:py-16"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2
                  className="font-display text-2xl font-semibold tracking-tight sm:text-3xl"
                  style={{ color: "var(--ink-primary)" }}
                >
                  Sign in with GitHub to dive below the surface
                </h2>
                <p
                  className="mt-2 text-sm leading-relaxed sm:text-base"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Connect with read-only GitHub OAuth to unlock the full{" "}
                  {meta.totalRepos}-repository index ({formatCompactNumber(meta.totalMerged30d)}{" "}
                  recent human merges), match with similar collaborator repos, and track your PR streak.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <SignInTriggerButton label="Sign in with GitHub" />
                <Link
                  href="/how-it-works"
                  className="btn-press btn-secondary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium"
                >
                  <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  How MergeTank works
                </Link>
              </div>
            </div>

            <div className="card-3d-stage mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="surface-card card-3d-tilt p-5">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: "var(--accent-cyan-soft)",
                    color: "var(--accent-cyan)",
                  }}
                  aria-hidden="true"
                >
                  <GitCompareArrows className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display mt-3.5 text-base font-semibold">
                  Similar repo finder
                </h3>
                <p
                  className="mt-1.5 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Pick one of your own GitHub repos and discover active projects
                  sharing your stack and topics to collaborate with like-minded
                  builders.
                </p>
              </div>

              <div className="surface-card card-3d-tilt p-5">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: "var(--accent-sun-soft)",
                    color: "var(--accent-sun)",
                  }}
                  aria-hidden="true"
                >
                  <Flame className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display mt-3.5 text-base font-semibold">
                  Green bar &amp; leaderboard
                </h3>
                <p
                  className="mt-1.5 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Click through to any repo, ship a PR, and sync your 16-week
                  contribution bar to climb the global activeness leaderboard.
                </p>
              </div>

              <div className="surface-card card-3d-tilt p-5">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: "var(--accent-coral-soft)",
                    color: "var(--accent-coral)",
                  }}
                  aria-hidden="true"
                >
                  <Trophy className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display mt-3.5 text-base font-semibold">
                  The Founding Ten
                </h3>
                <p
                  className="mt-1.5 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  The first 10 developers to click a repo here and open a real PR
                  earn a permanent plaque in the Hall of Fame.
                </p>
              </div>

              <div className="surface-card card-3d-tilt p-5">
                <span
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: "var(--accent-cyan-soft)",
                    color: "var(--accent-cyan)",
                  }}
                  aria-hidden="true"
                >
                  <GraduationCap className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <h3 className="font-display mt-3.5 text-base font-semibold">
                  38+ university hubs
                </h3>
                <p
                  className="mt-1.5 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  Explore active open-source repos maintained by student clubs
                  and labs across top NIRF India and global CS campuses.
                </p>
              </div>
            </div>
          </PixelScrollSection>
          </div>
        )}
      </main>

      <MascotGuide
        authenticated={authenticated}
        userLogin={session?.login ?? null}
        totalRepos={meta.totalRepos}
      />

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
            <Link href="/how-it-works" className="hover:underline">
              How it works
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
