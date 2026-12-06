import { NextResponse } from "next/server";
import {
  getPublicUser,
  isAdminLogin,
  isGitHubOAuthConfigured,
} from "@/lib/auth";

export async function GET() {
  const user = await getPublicUser();
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
    isAdmin: isAdminLogin(user?.login),
    oauthConfigured: isGitHubOAuthConfigured(),
  });
}
