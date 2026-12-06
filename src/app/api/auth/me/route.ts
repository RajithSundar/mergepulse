import { NextResponse } from "next/server";
import { getPublicUser, isGitHubOAuthConfigured } from "@/lib/auth";

export async function GET() {
  const user = await getPublicUser();
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
    oauthConfigured: isGitHubOAuthConfigured(),
  });
}
