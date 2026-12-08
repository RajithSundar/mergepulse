import Link from "next/link";
import { count, desc, gt } from "drizzle-orm";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ModerationQueue } from "@/components/ModerationQueue";
import { getSession, isAdminLogin } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  repositories,
  repoSubmissions,
  universityRequests,
  userProfiles,
  userTrackedRepos,
} from "@/db/schema";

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

  const [
    repos,
    uniRequests,
    usersList,
    syncedUsersCount,
    trackedClicksCount,
    indexedReposCount,
  ] = await Promise.all([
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
    db
      .select()
      .from(userProfiles)
      .orderBy(desc(userProfiles.activityScore), desc(userProfiles.lastSyncedAt))
      .limit(50),
    db
      .select({ value: count() })
      .from(userProfiles)
      .where(gt(userProfiles.lastSyncedAt, 0)),
    db.select({ value: count() }).from(userTrackedRepos),
    db.select({ value: count() }).from(repositories),
  ]);

  const totalSignedInUsers = usersList.length;
  const totalSyncedUsers = Number(syncedUsersCount[0]?.value ?? 0);
  const totalTrackedClicks = Number(trackedClicksCount[0]?.value ?? 0);
  const totalIndexedRepos = Number(indexedReposCount[0]?.value ?? 0);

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

        {/* Admin-only persistent user & platform overview */}
        <section
          aria-label="Platform overview"
          className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          <div className="surface-card p-4">
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Signed-in users
            </p>
            <p className="font-display font-mono-num mt-1.5 text-2xl font-semibold">
              {totalSignedInUsers}
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Synced contributors
            </p>
            <p
              className="font-display font-mono-num mt-1.5 text-2xl font-semibold"
              style={{ color: "var(--semantic-good)" }}
            >
              {totalSyncedUsers}
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Tracked repo clicks
            </p>
            <p
              className="font-display font-mono-num mt-1.5 text-2xl font-semibold"
              style={{ color: "var(--accent-violet-ink)" }}
            >
              {totalTrackedClicks}
            </p>
          </div>
          <div className="surface-card p-4">
            <p className="text-xs" style={{ color: "var(--ink-muted)" }}>
              Indexed repos
            </p>
            <p className="font-display font-mono-num mt-1.5 text-2xl font-semibold">
              {totalIndexedRepos}
            </p>
          </div>
        </section>

        {usersList.length > 0 && (
          <section
            aria-label="Registered users"
            className="surface-card mt-5 p-5"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-base font-semibold">
                Signed-in GitHub users
              </h2>
              <span
                className="font-mono-num text-xs"
                style={{ color: "var(--ink-muted)" }}
              >
                {usersList.length} stored in Turso
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {usersList.map((u) => (
                <a
                  key={u.login}
                  href={`https://github.com/${u.login}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium"
                  style={{
                    backgroundColor:
                      u.lastSyncedAt > 0
                        ? "var(--accent-lime-soft)"
                        : "var(--bg-subtle)",
                    color: "var(--ink-primary)",
                    border: "1px solid var(--border-hairline)",
                  }}
                >
                  <span className="font-mono-num">@{u.login}</span>
                  {u.lastSyncedAt > 0 && (
                    <span
                      className="font-mono-num"
                      style={{ color: "var(--ink-secondary)" }}
                    >
                      {u.activityScore} pts
                    </span>
                  )}
                </a>
              ))}
            </div>
          </section>
        )}

        <ModerationQueue
          initialRepos={repos}
          initialUniversities={uniRequests}
        />
      </main>
    </div>
  );
}
