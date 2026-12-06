import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { searchRepositories, type RepoSort } from "@/lib/queries";

const querySchema = z.object({
  q: z.string().max(120).optional(),
  language: z.string().max(40).optional(),
  topic: z.string().max(50).optional(),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  minExternalMerged: z.coerce.number().int().min(0).optional(),
  minExternalRate: z.coerce.number().min(0).max(100).optional(),
  maxMergeHours: z.coerce.number().min(0).max(720).optional(),
  mergedWithinDays: z.coerce.number().min(0).max(30).optional(),
  minStars: z.coerce.number().int().min(0).optional(),
  maxStars: z.coerce.number().int().min(0).optional(),
  goodFirstIssuesOnly: z
    .enum(["true", "false", "1", "0"])
    .transform((v) => v === "true" || v === "1")
    .optional(),
  hideBotHeavy: z
    .enum(["true", "false", "1", "0"])
    .transform((v) => v === "true" || v === "1")
    .optional(),
  sort: z
    .enum([
      "velocity",
      "recently_merged",
      "merged_30d",
      "external_merged_30d",
      "fastest_merge",
      "external_rate",
      "stars",
    ])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(60).default(24),
});

export async function GET(req: NextRequest) {
  const raw = Object.fromEntries(req.nextUrl.searchParams.entries());
  const parsed = querySchema.safeParse(raw);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid query parameters", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const result = await searchRepositories({
      ...parsed.data,
      sort: parsed.data.sort as RepoSort | undefined,
    });
    return NextResponse.json(result);
  } catch (err) {
    console.error("[GET /api/repos]", err);
    return NextResponse.json(
      { error: "Failed to query repositories" },
      { status: 500 }
    );
  }
}
