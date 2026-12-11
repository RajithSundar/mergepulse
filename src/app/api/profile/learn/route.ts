import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { buildAndSaveUserInterestProfile } from "@/lib/personalization";

export const maxDuration = 30;

export async function POST() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }

  try {
    const profile = await buildAndSaveUserInterestProfile(
      session.login,
      session.token
    );
    return NextResponse.json({ ok: true, profile });
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : "Failed to learn user profile";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
