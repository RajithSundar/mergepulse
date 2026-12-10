import type { Metadata } from "next";
import { desc, eq, gt } from "drizzle-orm";
import { Navbar } from "@/components/Navbar";
import { AuthGate } from "@/components/AuthGate";
import {
  ActivityDashboard,
  type ActivityMe,
  type LeaderboardEntry,
} from "@/components/ActivityDashboard";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  userContributions,
  userProfiles,
  userTrackedRepos,
} from "@/db/schema";
import { computeActivitySummary } from "@/lib/activity";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Activity & Leaderboard — MergeTank",
  description:
    "Track your open-source PR streak with a 16-week green contribution bar and climb the MergeTank global activeness leaderboard.",
};

export default async function ActivityPage() {
  const session = await getSession();
  if (!session) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="mobile-safe-main flex-1">
          <AuthGate
            title="Track your open-source streak"
            description="Sign in with GitHub to unlock your 16-week green contribution bar, automatic Via MergeTank PR attribution, and the Global Activeness Leaderboard."
          />
        </main>
      </div>
    );
  }

  await ensureSchema();
  const db = getDb();

  const leaderboardRows = await db
    .select()
    .from(userProfiles)
    .where(gt(userProfiles.lastSyncedAt, 0))
    .orderBy(desc(userProfiles.activityScore), desc(userProfiles.mergedPrs90d))
    .limit(50);

  const initialLeaderboard: LeaderboardEntry[] = leaderboardRows.map((row) => ({
    login: row.login,
    name: row.name,
    avatarUrl: row.avatarUrl,
    mergedPrs90d: row.mergedPrs90d,
    openPrs90d: row.openPrs90d,
    mergepulsePrs90d: row.mergepulsePrs90d,
    currentStreakDays: row.currentStreakDays,
    longestStreakDays: row.longestStreakDays,
    activityScore: row.activityScore,
    lastSyncedAt: row.lastSyncedAt ?? null,
  }));

  let initialMe: ActivityMe | null = null;

  if (session) {
    const loginKey = session.login.toLowerCase();
    const [profileRows, contribRows, trackedRows] = await Promise.all([
      db
        .select()
        .from(userProfiles)
        .where(eq(userProfiles.login, loginKey))
        .limit(1),
      db
        .select()
        .from(userContributions)
        .where(eq(userContributions.login, loginKey))
        .orderBy(desc(userContributions.occurredAt))
        .limit(100),
      db
        .select()
        .from(userTrackedRepos)
        .where(eq(userTrackedRepos.login, loginKey))
        .orderBy(desc(userTrackedRepos.startedAt))
        .limit(20),
    ]);

    const summary = computeActivitySummary(
      contribRows.map((c) => ({
        repoFullName: c.repoFullName,
        prNumber: c.prNumber,
        title: c.title,
        url: c.url,
        state: c.state as "MERGED" | "OPEN" | "CLOSED",
      createdAt: new Date(c.occurredAt).toISOString(),
      mergedAt:
        c.state === "MERGED" ? new Date(c.occurredAt).toISOString() : null,
      viaMergePulse: c.viaMergePulse,
    }))
  );

    initialMe = {
      login: session.login,
      name: session.name ?? session.login,
      avatarUrl: session.avatarUrl,
      lastSyncedAt:
        profileRows[0]?.lastSyncedAt && profileRows[0].lastSyncedAt > 0
          ? profileRows[0].lastSyncedAt
          : null,
      summary,
      contributions: contribRows.slice(0, 20).map((c) => ({
        id: c.id,
        repoFullName: c.repoFullName,
        prNumber: c.prNumber,
        title: c.title,
        url: c.url,
        state: c.state,
        occurredAt: c.occurredAt,
        viaMergePulse: c.viaMergePulse,
      })),
      trackedRepos: trackedRows.map((t) => ({
        repoId: t.repoId,
        fullName: t.fullName,
        startedAt: t.startedAt,
      })),
    };
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="mobile-safe-main mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <ActivityDashboard
          initialAuthenticated={Boolean(session)}
          initialMe={initialMe}
          initialLeaderboard={initialLeaderboard}
        />
      </main>
    </div>
  );
}
