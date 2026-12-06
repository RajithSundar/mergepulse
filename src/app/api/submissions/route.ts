import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getActiveGitHubToken, getSession, isAdminLogin } from "@/lib/auth";
import { enrichSingleRepo, parseRepoIdentifier } from "@/lib/github";
import { isTrustedCampusOrg } from "@/lib/university-matching";
import { getDb, ensureSchema } from "@/db";
import { repoSubmissions, repoUniversities } from "@/db/schema";

const submitSchema = z.object({
  repo: z.string().min(3).max(200),
  universitySlug: z.string().max(80).optional().nullable(),
  note: z.string().max(240).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sign in with GitHub first to flag a repository." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid GitHub repository slug or URL" },
      { status: 400 }
    );
  }

  const ident = parseRepoIdentifier(parsed.data.repo);
  if (!ident) {
    return NextResponse.json(
      { error: "Format must be owner/repo or a github.com repository URL" },
      { status: 400 }
    );
  }

  await ensureSchema();
  const db = getDb();
  const token = await getActiveGitHubToken();
  const fullName = `${ident.owner}/${ident.name}`;
  const universitySlug = parsed.data.universitySlug?.trim() || null;
  const now = Date.now();

  // Prevent duplicate pending submissions for the same repo
  const existing = await db
    .select({ id: repoSubmissions.id })
    .from(repoSubmissions)
    .where(
      and(
        eq(sql`lower(${repoSubmissions.fullName})`, fullName.toLowerCase()),
        eq(repoSubmissions.status, "pending")
      )
    )
    .limit(1);

  if (existing.length > 0 && !isAdminLogin(session.login)) {
    return NextResponse.json(
      { error: `${fullName} is already in the moderation queue.` },
      { status: 409 }
    );
  }

  // Hybrid trust: auto-approve if admin OR official curated campus org; otherwise queue for moderation
  const autoApprove =
    isAdminLogin(session?.login) ||
    isTrustedCampusOrg(ident.owner, universitySlug);

  let status: "approved" | "pending" = "pending";
  let velocityScore: number | null = null;

  if (autoApprove && token) {
    try {
      const enriched = await enrichSingleRepo(ident.owner, ident.name, token);
      if (enriched) {
        status = "approved";
        velocityScore = enriched.velocityScore;
        if (universitySlug) {
          await db
            .insert(repoUniversities)
            .values({
              repoId: enriched.fullName.toLowerCase(),
              universitySlug,
              submittedBy: session?.login ?? "trusted-org",
              createdAt: now,
            })
            .onConflictDoNothing();
        }
      }
    } catch {
      // Fall back to pending moderation queue if enrichment fails
    }
  }

  await db.insert(repoSubmissions).values({
    id: crypto.randomUUID(),
    fullName,
    universitySlug,
    note: parsed.data.note?.trim() || null,
    submittedBy: session?.login ?? "anonymous",
    status,
    createdAt: now,
  });

  return NextResponse.json({
    ok: true,
    status,
    fullName,
    owner: ident.owner,
    name: ident.name,
    velocityScore,
  });
}
