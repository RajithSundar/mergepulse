import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isGitHubOAuthConfigured, OAUTH_STATE_COOKIE } from "@/lib/auth";

function getRequestOrigin(req: NextRequest): string {
  const proto =
    req.headers.get("x-forwarded-proto") ??
    req.nextUrl.protocol.replace(":", "");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (host) return `${proto}://${host}`;
  return req.nextUrl.origin;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req);

  if (!isGitHubOAuthConfigured()) {
    return NextResponse.redirect(new URL("/?auth=oauth_unconfigured", origin));
  }

  const state = crypto.randomBytes(16).toString("hex");
  const redirectUri = `${origin}/api/auth/github/callback`;

  const params = new URLSearchParams({
    client_id: process.env.GITHUB_CLIENT_ID!.trim(),
    redirect_uri: redirectUri,
    scope: "read:user",
    state,
  });

  const res = NextResponse.redirect(
    `https://github.com/login/oauth/authorize?${params.toString()}`
  );

  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
    maxAge: 60 * 10,
  });

  return res;
}
