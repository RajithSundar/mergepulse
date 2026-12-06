import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  encryptSession,
  fetchGitHubUserProfile,
  SESSION_COOKIE,
} from "@/lib/auth";

const patSchema = z.object({
  token: z.string().min(20).max(255),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = patSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid GitHub personal access token" },
      { status: 400 }
    );
  }

  try {
    const token = parsed.data.token.trim();
    const profile = await fetchGitHubUserProfile(token);
    const sealed = encryptSession({
      ...profile,
      token,
      source: "pat",
    });

    const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol;
    const res = NextResponse.json({
      authenticated: true,
      user: { ...profile, source: "pat" as const },
    });

    res.cookies.set(SESSION_COOKIE, sealed, {
      httpOnly: true,
      sameSite: "lax",
      secure: proto.startsWith("https"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return res;
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to verify GitHub token";
    return NextResponse.json({ error: msg }, { status: 401 });
  }
}
