import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";

export const metadata = {
  title: "Terms of Use — MergePulse",
  description:
    "Terms of use, non-affiliation notice, and acceptable use rules for MergePulse.",
};

export default function TermsPage() {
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
          Terms of Use
        </h1>
        <p className="font-mono-num mt-2 text-xs" style={{ color: "var(--ink-muted)" }}>
          Last updated: December 7, 2026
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
              1. Independent project & non-affiliation
            </h2>
            <p className="mt-2">
              MergePulse is an independent open-source discovery tool. MergePulse is not affiliated with, endorsed by, or sponsored by GitHub, Inc. or any university, institute, or student organization listed on the platform (including NIRF India and global universities). All university names, repository names, and trademarks belong to their respective owners.
            </p>
          </section>

          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              2. Public data & accuracy disclaimer
            </h2>
            <p className="mt-2">
              Repository metrics, Velocity Scores, turnaround times, and bot ratios are automated calculations derived from publicly available GH Archive and GitHub API data. They are provided &ldquo;as is&rdquo; for informational purposes without warranty of accuracy, completeness, or availability.
            </p>
          </section>

          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              3. Acceptable use & moderation
            </h2>
            <p className="mt-2">
              You agree not to abuse MergePulse sync endpoints, submit spam or misleading repository entries, or attempt to bypass authentication or rate limits. Moderators may approve, reject, or remove any submitted repository or university listing at their discretion.
            </p>
          </section>

          <section className="surface-card p-6">
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: "var(--ink-primary)" }}
            >
              4. Intellectual property & contact
            </h2>
            <p className="mt-2">
              The MergePulse source code is licensed under the GNU Affero General Public License v3.0 (AGPL-3.0), with copyright retained by RajithSundar. The MergePulse name, brand, and logo remain the exclusive trademark of RajithSundar and may not be used for competing services without prior written permission. Indexed open-source repositories remain licensed under their own respective licenses on GitHub.
            </p>
            <p className="mt-2">
              For takedown requests, trademark concerns, or questions about these terms, contact{" "}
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
