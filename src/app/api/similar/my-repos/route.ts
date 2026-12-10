import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

interface GitHubUserRepo {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  language: string | null;
  topics?: string[];
  stargazers_count: number;
  fork: boolean;
  private: boolean;
  html_url: string;
  updated_at: string;
}

export async function GET() {
  const session = await getSession();
  if (!session?.token) {
    return NextResponse.json(
      { error: "Sign in with GitHub to load your repositories." },
      { status: 401 }
    );
  }

  try {
    const url = `https://api.github.com/users/${encodeURIComponent(
      session.login
    )}/repos?type=owner&sort=updated&per_page=50`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${session.token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "MergeTank/0.1",
      },
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `GitHub API returned HTTP ${res.status}` },
        { status: 502 }
      );
    }

    const raw = (await res.json()) as GitHubUserRepo[];
    const repos = raw
      .filter((r) => !r.private)
      .map((r) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        description: r.description,
        primaryLanguage: r.language,
        topics: Array.isArray(r.topics) ? r.topics : [],
        stars: r.stargazers_count,
        isFork: r.fork,
        htmlUrl: r.html_url,
        updatedAt: r.updated_at,
      }));

    return NextResponse.json({ repos });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to load GitHub repositories";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
