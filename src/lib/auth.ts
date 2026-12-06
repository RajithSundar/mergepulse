import crypto from "node:crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "mp_session";
export const OAUTH_STATE_COOKIE = "mp_oauth_state";

export interface GitHubSession {
  login: string;
  name: string | null;
  avatarUrl: string;
  token: string;
  source: "oauth" | "pat";
}

export interface PublicUser {
  login: string;
  name: string | null;
  avatarUrl: string;
  source: "oauth" | "pat";
}

function getEncryptionKey(): Buffer {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (!envSecret && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be set in production");
  }
  const secret = envSecret || `mergepulse-local-dev-key-${process.cwd()}`;
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSession(session: GitHubSession): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(session), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function decryptSession(raw: string): GitHubSession | null {
  try {
    const buf = Buffer.from(raw, "base64url");
    if (buf.length < 28) return null;
    const iv = buf.subarray(0, 12);
    const tag = buf.subarray(12, 28);
    const ciphertext = buf.subarray(28);
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]);
    const parsed = JSON.parse(decrypted.toString("utf8")) as GitHubSession;
    if (!parsed.login || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isGitHubOAuthConfigured(): boolean {
  return Boolean(
    process.env.GITHUB_CLIENT_ID?.trim() &&
      process.env.GITHUB_CLIENT_SECRET?.trim()
  );
}

export function isAdminLogin(login: string | null | undefined): boolean {
  if (!login) return false;
  const raw = process.env.ADMIN_GITHUB_LOGINS?.trim() || "RajithSundar";
  const allowed = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(login.toLowerCase());
}

export async function getSession(): Promise<GitHubSession | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  return decryptSession(raw);
}

export async function getPublicUser(): Promise<PublicUser | null> {
  const session = await getSession();
  if (!session) return null;
  return {
    login: session.login,
    name: session.name,
    avatarUrl: session.avatarUrl,
    source: session.source,
  };
}

/**
 * Returns the signed-in user's GitHub token first, falling back to server GITHUB_TOKEN.
 */
export async function getActiveGitHubToken(): Promise<string | null> {
  const session = await getSession();
  if (session?.token) return session.token;
  const envToken = process.env.GITHUB_TOKEN?.trim();
  return envToken || null;
}

export async function fetchGitHubUserProfile(token: string): Promise<{
  login: string;
  name: string | null;
  avatarUrl: string;
}> {
  const res = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "MergePulse/0.1",
    },
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`GitHub rejected the token (HTTP ${res.status})`);
  }

  const data = (await res.json()) as {
    login?: string;
    name?: string | null;
    avatar_url?: string;
  };

  if (!data.login) {
    throw new Error("Could not read GitHub user profile");
  }

  return {
    login: data.login,
    name: data.name ?? null,
    avatarUrl: data.avatar_url ?? "",
  };
}

/**
 * Revokes both the OAuth grant and access token on GitHub so the user must
 * re-authorize on their next sign-in (instead of GitHub silently auto-approving).
 */
export async function revokeGitHubGrant(token: string): Promise<boolean> {
  const clientId = process.env.GITHUB_CLIENT_ID?.trim();
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return false;

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  try {
    const res = await fetch(
      `https://api.github.com/applications/${encodeURIComponent(clientId)}/grant`,
      {
        method: "DELETE",
        headers: {
          Authorization: `Basic ${basic}`,
          Accept: "application/vnd.github+json",
          "Content-Type": "application/json",
          "User-Agent": "MergePulse/0.1",
        },
        body: JSON.stringify({ access_token: token }),
      }
    );
    return res.status === 204 || res.status === 404;
  } catch {
    return false;
  }
}
