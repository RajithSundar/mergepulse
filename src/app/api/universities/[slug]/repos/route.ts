import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getActiveGitHubToken, getSession } from "@/lib/auth";
import { enrichSingleRepo, parseRepoIdentifier } from "@/lib/github";
import { getDb } from "@/db";
import { repoUniversities } from "@/db/schema";
import { getUniversityDetail } from "@/lib/universities";

const bodySchema = z.object({
  repo: z.string().min(3).max(200),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const detail = await getUniversityDetail(slug);
  if (!detail) {
    return NextResponse.json({ error: "University not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a repository like owner/name or a GitHub URL" },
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

  const token = await getActiveGitHubToken();
  if (!token) {
    return NextResponse.json(
      { error: "Sign in with GitHub first to submit and score a campus repo." },
      { status: 401 }
    );
  }

  try {
    const result = await enrichSingleRepo(ident.owner, ident.name, token);
    if (!result) {
      return NextResponse.json(
        { error: "Repository not found or is a fork" },
        { status: 404 }
      );
    }

    const session = await getSession();
    const db = getDb();
    const repoId = result.fullName.toLowerCase();

    await db
      .insert(repoUniversities)
      .values({
        repoId,
        universitySlug: slug,
        submittedBy: session?.login ?? "community",
        createdAt: Date.now(),
      })
      .onConflictDoNothing();

    return NextResponse.json({ ok: true, repo: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to submit repo";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
