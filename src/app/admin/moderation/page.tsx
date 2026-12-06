import Link from "next/link";
import { desc } from "drizzle-orm";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ModerationQueue } from "@/components/ModerationQueue";
import { getSession, isAdminLogin } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { repoSubmissions, universityRequests } from "@/db/schema";

export const dynamic = "force-dynamic";

export default async function ModerationPage() {
  const session = await getSession();
  const allowed = isAdminLogin(session?.login);

  if (!allowed) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16 text-center">
          <h1 className="font-display text-2xl font-semibold">
            Moderator access required
          </h1>
          <p className="mt-2 text-sm" style={{ color: "var(--ink-secondary)" }}>
            Sign in with an authorized moderator GitHub account to review flagged repositories and university requests.
          </p>
          <Link
            href="/"
            className="btn-press btn-primary mt-6 inline-block px-5 py-2.5 text-sm font-medium"
          >
            Back to MergePulse
          </Link>
        </main>
      </div>
    );
  }

  await ensureSchema();
  const db = getDb();

  const [repos, uniRequests] = await Promise.all([
    db
      .select()
      .from(repoSubmissions)
      .orderBy(desc(repoSubmissions.createdAt))
      .limit(100),
    db
      .select()
      .from(universityRequests)
      .orderBy(desc(universityRequests.createdAt))
      .limit(100),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />

      <main className="mobile-safe-main mx-auto w-full max-w-[1120px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium"
          style={{ color: "var(--ink-secondary)" }}
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
          Back to home
        </Link>

        <div className="mt-5 flex items-center gap-3">
          <span
            className="inline-flex h-10 w-10 items-center justify-center rounded-full"
            style={{
              backgroundColor: "var(--accent-lime)",
              border: "1.5px solid var(--ink-primary)",
            }}
            aria-hidden="true"
          >
            <ShieldCheck className="h-5 w-5" strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Moderation queue
            </h1>
            <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
              Review student-flagged repos (from topic:mergepulse or submissions) and campus requests
            </p>
          </div>
        </div>

        <ModerationQueue
          initialRepos={repos}
          initialUniversities={uniRequests}
        />
      </main>
    </div>
  );
}
