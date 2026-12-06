import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getActiveGitHubToken, getSession, isAdminLogin } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import {
  repoSubmissions,
  repoUniversities,
  universities,
  universityRequests,
} from "@/db/schema";
import { enrichSingleRepo, parseRepoIdentifier } from "@/lib/github";

const actionSchema = z.object({
  kind: z.enum(["repo", "university"]),
  id: z.string().min(1),
  action: z.enum(["approve", "reject"]),
});

export async function GET() {
  const session = await getSession();
  if (!isAdminLogin(session?.login)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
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

  return NextResponse.json({
    repoSubmissions: repos,
    universityRequests: uniRequests,
  });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!isAdminLogin(session?.login)) {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid moderation action" }, { status: 400 });
  }

  await ensureSchema();
  const db = getDb();
  const { kind, id, action } = parsed.data;

  if (kind === "repo") {
    const [sub] = await db
      .select()
      .from(repoSubmissions)
      .where(eq(repoSubmissions.id, id))
      .limit(1);

    if (!sub) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }

    if (action === "reject") {
      await db
        .update(repoSubmissions)
        .set({ status: "rejected" })
        .where(eq(repoSubmissions.id, id));
      return NextResponse.json({ ok: true, status: "rejected" });
    }

    const token = await getActiveGitHubToken();
    if (!token) {
      return NextResponse.json(
        { error: "Sign in with GitHub to approve and score repositories." },
        { status: 401 }
      );
    }

    const ident = parseRepoIdentifier(sub.fullName);
    if (!ident) {
      return NextResponse.json({ error: "Invalid repository slug" }, { status: 400 });
    }

    const enriched = await enrichSingleRepo(ident.owner, ident.name, token);
    if (!enriched) {
      return NextResponse.json(
        { error: "Repository not found on GitHub or is a fork" },
        { status: 404 }
      );
    }

    if (sub.universitySlug) {
      await db
        .insert(repoUniversities)
        .values({
          repoId: enriched.fullName.toLowerCase(),
          universitySlug: sub.universitySlug,
          submittedBy: sub.submittedBy,
          createdAt: Date.now(),
        })
        .onConflictDoNothing();
    }

    await db
      .update(repoSubmissions)
      .set({ status: "approved" })
      .where(eq(repoSubmissions.id, id));

    return NextResponse.json({
      ok: true,
      status: "approved",
      fullName: enriched.fullName,
      velocityScore: enriched.velocityScore,
    });
  }

  // kind === "university"
  const [reqRow] = await db
    .select()
    .from(universityRequests)
    .where(eq(universityRequests.id, id))
    .limit(1);

  if (!reqRow) {
    return NextResponse.json({ error: "University request not found" }, { status: 404 });
  }

  if (action === "reject") {
    await db
      .update(universityRequests)
      .set({ status: "rejected" })
      .where(eq(universityRequests.id, id));
    return NextResponse.json({ ok: true, status: "rejected" });
  }

  await db
    .insert(universities)
    .values({
      slug: reqRow.slug,
      name: reqRow.name,
      shortName: reqRow.shortName,
      country: reqRow.country,
      rankingCategory: reqRow.rankingCategory,
      rankingPosition: 99,
      domain: reqRow.domain,
      githubOrgs: reqRow.githubOrgs,
    })
    .onConflictDoUpdate({
      target: universities.slug,
      set: {
        name: reqRow.name,
        shortName: reqRow.shortName,
        country: reqRow.country,
        domain: reqRow.domain,
        githubOrgs: reqRow.githubOrgs,
      },
    });

  await db
    .update(universityRequests)
    .set({ status: "approved" })
    .where(eq(universityRequests.id, id));

  return NextResponse.json({ ok: true, status: "approved", slug: reqRow.slug });
}
