import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import { UniversitiesDirectory } from "@/components/UniversitiesDirectory";
import { listUniversities } from "@/lib/universities";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function UniversitiesPage() {
  const session = await getSession();
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mobile-safe-main flex-1">
          <AuthGate
            title="Dive into campus hubs"
            description="Sign in with GitHub to browse 38+ NIRF India & global university open-source hubs, sync campus orgs, and ship PRs with student builders."
          />
        </main>
      </div>
    );
  }

  const items = await listUniversities();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-5 max-w-2xl">
          <h1
            className="font-display text-3xl font-semibold tracking-tight sm:text-5xl"
            style={{ color: "var(--ink-primary)" }}
          >
            Contribute by university
          </h1>
          <p
            className="mt-2.5 text-base leading-relaxed"
            style={{ color: "var(--ink-secondary)" }}
          >
            Pick your university from top NIRF India engineering institutes and global CS rankings to explore active repositories maintained by students, coding clubs, and labs.
          </p>
        </div>

        <UniversitiesDirectory initialUniversities={items} />
      </main>
    </div>
  );
}
