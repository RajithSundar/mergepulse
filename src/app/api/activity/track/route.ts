import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { userTrackedRepos } from "@/db/schema";

const trackSchema = z.object({
  fullName: z.string().regex(/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ tracked: false }, { status: 200 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid repo" }, { status: 400 });
  }

  await ensureSchema();
  const db = getDb();
  const repoId = parsed.data.fullName.toLowerCase();

  await db
    .insert(userTrackedRepos)
    .values({
      login: session.login.toLowerCase(),
      repoId,
      fullName: parsed.data.fullName,
      startedAt: Date.now(),
    })
    .onConflictDoUpdate({
      target: [userTrackedRepos.login, userTrackedRepos.repoId],
      set: { startedAt: Date.now() },
    });

  return NextResponse.json({ tracked: true, fullName: parsed.data.fullName });
}
