import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getActiveGitHubToken } from "@/lib/auth";
import { enrichSingleRepo, parseRepoIdentifier } from "@/lib/github";
import { getRepositoryDetail } from "@/lib/queries";

const bodySchema = z.object({
  repo: z.string().min(3).max(200),
});

export async function POST(req: NextRequest) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(json);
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
    const existing = await getRepositoryDetail(ident.owner, ident.name);
    if (existing) {
      return NextResponse.json({
        fullName: existing.fullName,
        owner: existing.owner,
        name: existing.name,
        velocityScore: existing.velocityScore,
        cached: true,
      });
    }
    return NextResponse.json(
      {
        error:
          "Sign in with GitHub first so MergePulse can query GitHub GraphQL with your token.",
      },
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
    return NextResponse.json({
      ...result,
      owner: ident.owner,
      name: ident.name,
      cached: false,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to inspect repo";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
