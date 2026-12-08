import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export const metadata = {
  title: "Privacy Policy — MergePulse",
  description:
    "How MergePulse handles GitHub OAuth sessions, strictly necessary cookies, and public open-source data.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[820px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>

        <h1
          className="font-display mt-6 text-3xl font-semibold tracking-tight sm:text-4xl"
          style={{ color: "var(--ink-primary)" }}
        >
          Privacy Policy
        </h1>
        <p className="font-mono-num mt-2 text-xs" style={{ color: "var(--ink-muted)" }}>
          Last updated: December 8, 2026
        </p>

        <div
          className="mt-8 space-y-6 text-sm leading-relaxed"
          style={{ color: "var(--ink-secondary)" }}
        >
          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              1. Data we collect
            </h2>
            <p className="mt-2">
              MergePulse is designed to collect the minimum data needed to operate:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>GitHub Sign-in (read-only):</strong>{" "}
                When you sign in with GitHub (<code className="font-mono-num">read:user</code> scope), we store your public GitHub username, display name, and avatar URL in our database, and keep your OAuth access token only inside an AES-256-GCM encrypted <code className="font-mono-num">httpOnly</code> cookie in your browser (never written to our database).
              </li>
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>Contribution activity &amp; leaderboard:</strong>{" "}
                When signed in, clicking outbound repository links records the repository name so we can attribute future public PRs. If you click <strong style={{ color: "var(--ink-primary)" }}>Sync my GitHub activity</strong>, we store your public PR counts, streaks, and activity score for the public leaderboard.
              </li>
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>Voluntary submissions:</strong>{" "}
                If you flag a repository or request a university, we store the repository name, optional note, target university, and your GitHub username in our database for moderation.
              </li>
              <li>
                <strong style={{ color: "var(--ink-primary)" }}>Public repository metadata:</strong>{" "}
                MergePulse indexes publicly available open-source GitHub repository statistics from GH Archive and the GitHub GraphQL API.
              </li>
            </ul>
          </section>

          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              2. Cookies
            </h2>
            <p className="mt-2">
              MergePulse uses only two strictly necessary cookies:
            </p>
            <ul className="mt-2 list-disc space-y-1.5 pl-5">
              <li>
                <code className="font-mono-num">mp_session</code> — encrypted <code className="font-mono-num">httpOnly</code> session cookie keeping you signed in (up to 30 days, cleared immediately on sign-out).
              </li>
              <li>
                <code className="font-mono-num">mp_oauth_state</code> — temporary 10-minute CSRF protection cookie used only during GitHub OAuth sign-in.
              </li>
            </ul>
            <p className="mt-2">
              We do not use advertising cookies, cross-site trackers, or third-party behavioral analytics.
            </p>
          </section>

          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              3. Infrastructure & third-party services
            </h2>
            <p className="mt-2">
              MergePulse relies on the following service providers: Vercel (web hosting, edge delivery, and cookie-free aggregated Web Analytics / Speed Insights), Turso (database storage), GitHub (OAuth authentication and public GraphQL API), GH Archive (public GitHub event archive), and Google Fonts (web typography). Standard request metadata such as IP addresses may be processed by these providers to deliver the service.
            </p>
          </section>

          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              4. Revocation, deletion & your rights
            </h2>
            <p className="mt-2">
              You can revoke MergePulse&apos;s access to your GitHub account at any time by clicking <strong style={{ color: "var(--ink-primary)" }}>Sign out</strong> inside MergePulse (which revokes your GitHub OAuth grant immediately and deletes your session cookie) or from your GitHub Authorized OAuth Apps settings.
            </p>
            <p className="mt-2">
              To request deletion of a submission, removal of an indexed repository, or to exercise rights under GDPR, India&apos;s DPDP Act, or CCPA, email{" "}
              <a
                href="mailto:saucecodyt@gmail.com"
                className="underline"
                style={{ color: "var(--ink-primary)" }}
              >
                saucecodyt@gmail.com
              </a>
              .
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}
