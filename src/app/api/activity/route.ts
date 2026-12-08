import { NextResponse } from "next/server";
import { desc, eq, gt } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  userContributions,
  userProfiles,
  userTrackedRepos,
} from "@/db/schema";
import { computeActivitySummary } from "@/lib/activity";

export async function GET() {
  await ensureSchema();
  const db = getDb();
  const session = await getSession();

  const leaderboard = await db
    .select()
    .from(userProfiles)
    .where(gt(userProfiles.lastSyncedAt, 0))
    .orderBy(desc(userProfiles.activityScore), desc(userProfiles.mergedPrs90d))
    .limit(50);

  if (!session) {
    return NextResponse.json({
      authenticated: false,
      me: null,
      leaderboard,
    });
  }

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
      mergedAt: c.state === "MERGED" ? new Date(c.occurredAt).toISOString() : null,
      viaMergePulse: c.viaMergePulse,
    }))
  );

  return NextResponse.json({
    authenticated: true,
    me: {
      login: session.login,
      name: session.name ?? session.login,
      avatarUrl: session.avatarUrl,
      profile: profileRows[0]
        ? {
            ...profileRows[0],
            lastSyncedAt:
              profileRows[0].lastSyncedAt > 0
                ? profileRows[0].lastSyncedAt
                : null,
          }
        : null,
      summary,
      contributions: contribRows.slice(0, 20),
      trackedRepos: trackedRows,
    },
    leaderboard,
  });
}
