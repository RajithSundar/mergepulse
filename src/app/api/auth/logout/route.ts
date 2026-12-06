import { NextResponse } from "next/server";
import { getSession, revokeGitHubGrant, SESSION_COOKIE } from "@/lib/auth";

export async function POST() {
  const session = await getSession();
  let revoked = false;

  if (session?.token && session.source === "oauth") {
    revoked = await revokeGitHubGrant(session.token);
  }

  const res = NextResponse.json({ ok: true, revoked });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
