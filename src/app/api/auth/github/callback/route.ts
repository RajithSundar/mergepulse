import { NextRequest, NextResponse } from "next/server";
import {
  encryptSession,
  fetchGitHubUserProfile,
  isGitHubOAuthConfigured,
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
} from "@/lib/auth";
import { getDb, ensureSchema } from "@/db";
import { userProfiles } from "@/db/schema";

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

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const expectedState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/?auth=state_mismatch", origin));
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: process.env.GITHUB_CLIENT_ID!.trim(),
        client_secret: process.env.GITHUB_CLIENT_SECRET!.trim(),
        code,
        redirect_uri: `${origin}/api/auth/github/callback`,
      }),
    });

    const tokenJson = (await tokenRes.json()) as {
      access_token?: string;
      error?: string;
    };

    if (!tokenJson.access_token) {
      return NextResponse.redirect(new URL("/?auth=token_exchange_failed", origin));
    }

    const profile = await fetchGitHubUserProfile(tokenJson.access_token);

    // Persist public GitHub profile in Turso on sign-in (never stores OAuth token)
    try {
      await ensureSchema();
      const db = getDb();
      await db
        .insert(userProfiles)
        .values({
          login: profile.login.toLowerCase(),
          name: profile.name ?? profile.login,
          avatarUrl: profile.avatarUrl ?? "",
          lastSyncedAt: 0,
        })
        .onConflictDoUpdate({
          target: userProfiles.login,
          set: {
            name: profile.name ?? profile.login,
            avatarUrl: profile.avatarUrl ?? "",
          },
        });
    } catch (dbErr) {
      console.error("[GET /api/auth/github/callback] profile upsert failed", dbErr);
    }

    const sealed = encryptSession({
      ...profile,
      token: tokenJson.access_token,
      source: "oauth",
    });

    const res = NextResponse.redirect(new URL("/?justSignedIn=1", origin));
    res.cookies.delete(OAUTH_STATE_COOKIE);
    res.cookies.set(SESSION_COOKIE, sealed, {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    console.error("[GET /api/auth/github/callback]", err);
    return NextResponse.redirect(new URL("/?auth=callback_failed", origin));
  }
}
