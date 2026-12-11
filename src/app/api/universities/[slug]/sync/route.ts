import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { enrichRepoBatch } from "@/lib/github";
import { getDb } from "@/db";
import { repoUniversities } from "@/db/schema";
import { getUniversityDetail } from "@/lib/universities";
import { invalidateCache } from "@/lib/cache";

export async function POST(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const detail = await getUniversityDetail(slug);
  if (!detail) {
    return NextResponse.json({ error: "University not found" }, { status: 404 });
  }

  const session = await getSession();
  const token = session?.token;
  if (!token) {
    return NextResponse.json(
      { error: "Sign in with GitHub first to sync live campus repositories." },
      { status: 401 }
    );
  }

  const { university } = detail;
  const orgClauses = university.githubOrgs.map((org) => `org:${org}`).join(" ");
  const searchQueries: string[] = [];

  if (orgClauses) {
    searchQueries.push(`${orgClauses} is:public archived:false sort:updated-desc`);
  }
  searchQueries.push(
    `"${university.shortName}" is:public archived:false stars:>5 sort:updated-desc`
  );

  const targets: Array<{ owner: string; name: string }> = [];
  const seen = new Set<string>();

  try {
    for (const q of searchQueries) {
      if (targets.length >= 20) break;
      const gql = `query {
        search(query: ${JSON.stringify(q)}, type: REPOSITORY, first: 20) {
          nodes {
            ... on Repository {
              nameWithOwner
              isFork
            }
          }
        }
      }`;

      const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "User-Agent": "MergeTank/0.1",
        },
        body: JSON.stringify({ query: gql }),
      });

      if (!res.ok) continue;
      const json = (await res.json()) as {
        data?: {
          search?: {
            nodes?: Array<{ nameWithOwner?: string; isFork?: boolean }>;
          };
        };
      };

      for (const n of json.data?.search?.nodes ?? []) {
        if (!n.nameWithOwner || n.isFork) continue;
        const key = n.nameWithOwner.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        const [owner, name] = n.nameWithOwner.split("/");
        if (owner && name) targets.push({ owner, name });
        if (targets.length >= 20) break;
      }
    }

    const db = getDb();
    let synced = 0;

    for (let i = 0; i < targets.length; i += 10) {
      const batch = targets.slice(i, i + 10);
      const { results } = await enrichRepoBatch(batch, token);
      for (const r of results) {
        await db
          .insert(repoUniversities)
          .values({
            repoId: r.fullName.toLowerCase(),
            universitySlug: slug,
            submittedBy: session?.login ?? "campus-sync",
            createdAt: Date.now(),
          })
          .onConflictDoNothing();
        synced += 1;
      }
    }

    invalidateCache();

    return NextResponse.json({
      ok: true,
      synced,
      university: university.shortName,
    });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to sync campus repos";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
