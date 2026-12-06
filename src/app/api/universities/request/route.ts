import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { universityRequests } from "@/db/schema";

const requestSchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: z.string().min(3).max(120),
  shortName: z.string().min(2).max(40),
  country: z.string().min(2).max(60),
  rankingCategory: z.enum(["NIRF India", "Global", "Community"]).default("Community"),
  domain: z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/i),
  githubOrgs: z.array(z.string().regex(/^[A-Za-z0-9-]+$/)).max(10).default([]),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: "Sign in with GitHub first to submit a university request." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please check university name, domain, and GitHub org format" },
      { status: 400 }
    );
  }

  await ensureSchema();
  const db = getDb();

  const existing = await db
    .select({ id: universityRequests.id })
    .from(universityRequests)
    .where(
      and(
        eq(universityRequests.slug, parsed.data.slug),
        eq(universityRequests.status, "pending")
      )
    )
    .limit(1);

  if (existing.length > 0) {
    return NextResponse.json(
      { error: `A request for ${parsed.data.shortName} is already pending review.` },
      { status: 409 }
    );
  }

  await db.insert(universityRequests).values({
    id: crypto.randomUUID(),
    slug: parsed.data.slug,
    name: parsed.data.name,
    shortName: parsed.data.shortName,
    country: parsed.data.country,
    rankingCategory: parsed.data.rankingCategory,
    domain: parsed.data.domain.toLowerCase(),
    githubOrgs: JSON.stringify(parsed.data.githubOrgs),
    submittedBy: session.login,
    status: "pending",
    createdAt: Date.now(),
  });

  return NextResponse.json({ ok: true, slug: parsed.data.slug });
}
