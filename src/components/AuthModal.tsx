"use client";

import { useState, useEffect } from "react";
import { X, Loader2, LogOut, KeyRound, Github } from "lucide-react";
import type { PublicUser } from "@/lib/auth";

interface AuthModalProps {
  user: PublicUser | null;
  oauthConfigured: boolean;
  onClose: () => void;
  onAuthChange: (user: PublicUser | null) => void;
}

export function AuthModal({
  user,
  oauthConfigured,
  onClose,
  onAuthChange,
}: AuthModalProps) {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function handlePatSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!token.trim() || loading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/pat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: token.trim() }),
      });
      const data = (await res.json()) as {
        user?: PublicUser;
        error?: string;
      };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Could not verify GitHub token");
        setLoading(false);
        return;
      }
      onAuthChange(data.user);
      onClose();
    } catch {
      setError("Network error while verifying token");
      setLoading(false);
    }
  }

  async function handleLogout() {
    setLoading(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      onAuthChange(null);
      onClose();
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
      style={{ backgroundColor: "rgba(11, 11, 13, 0.48)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="sheet-panel sm:modal-panel w-full max-w-md rounded-t-2xl p-6 sm:rounded-2xl"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
        }}
      >
        <div
          className="mx-auto mb-4 h-1 w-10 rounded-full sm:hidden"
          style={{ backgroundColor: "var(--border-strong)" }}
          aria-hidden="true"
        />

        <div className="flex items-start justify-between gap-4">
          <h2
            id="auth-modal-title"
            className="font-display text-xl font-semibold"
            style={{ color: "var(--ink-primary)" }}
          >
            {user ? "GitHub account" : "Sign in with GitHub"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="btn-press rounded-lg p-1.5 cursor-pointer"
            style={{ color: "var(--ink-secondary)" }}
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>

        {user ? (
          <div className="mt-5 space-y-5">
            <div
              className="flex items-center gap-3.5 rounded-xl p-4"
              style={{
                backgroundColor: "var(--bg-canvas)",
                border: "1px solid var(--border-hairline)",
              }}
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.login}
                  className="h-11 w-11 rounded-full"
                  style={{ border: "1.5px solid var(--ink-primary)" }}
                />
              ) : (
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: "var(--accent-lime)",
                    border: "1.5px solid var(--ink-primary)",
                  }}
                >
                  <Github className="h-5 w-5" strokeWidth={1.75} />
                </div>
              )}
              <div className="min-w-0">
                <p
                  className="font-display truncate text-base font-semibold"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {user.name ?? user.login}
                </p>
                <p
                  className="font-mono-num truncate text-xs"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  @{user.login} · {user.source === "oauth" ? "OAuth session" : "Personal token"}
                </p>
              </div>
            </div>

            <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
              Your GitHub token is stored in an encrypted httpOnly cookie and used automatically when you inspect repositories live.
            </p>

            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="btn-press btn-secondary px-4 py-2 text-sm font-medium cursor-pointer"
              >
                Done
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={handleLogout}
                className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2 text-sm font-medium cursor-pointer disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-5">
            <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
              Connect GitHub so MergePulse can query GitHub GraphQL with your 5,000 req/hr quota when inspecting repositories on demand.
            </p>

            {oauthConfigured ? (
              <a
                href="/api/auth/github"
                className="btn-press btn-primary flex w-full items-center justify-center gap-2.5 py-3 text-sm font-medium"
              >
                <Github className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Continue with GitHub OAuth
              </a>
            ) : (
              <div
                className="rounded-xl p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  border: "1px solid var(--border-hairline)",
                  color: "var(--ink-secondary)",
                }}
              >
                <p className="font-medium" style={{ color: "var(--ink-primary)" }}>
                  GitHub OAuth ready once keys are added
                </p>
                <p className="mt-1">
                  Add <code className="font-mono-num">GITHUB_CLIENT_ID</code> and{" "}
                  <code className="font-mono-num">GITHUB_CLIENT_SECRET</code> to{" "}
                  <code className="font-mono-num">.env.local</code> for one-click OAuth, or connect directly with a GitHub token below.
                </p>
              </div>
            )}

            <div
              className="border-t pt-4"
              style={{ borderColor: "var(--border-hairline)" }}
            >
              <form onSubmit={handlePatSubmit} className="space-y-3">
                <label
                  htmlFor="github-pat-input"
                  className="flex items-center gap-1.5 text-sm font-medium"
                  style={{ color: "var(--ink-primary)" }}
                >
                  <KeyRound className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                  Connect with GitHub token
                </label>
                <input
                  id="github-pat-input"
                  type="password"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="ghp_... or github_pat_..."
                  autoCapitalize="none"
                  autoCorrect="off"
                  enterKeyHint="go"
                  className="control-input w-full px-3.5 py-2.5 text-sm font-mono-num"
                  disabled={loading}
                />

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg px-3 py-2 text-sm"
                    style={{
                      backgroundColor: "var(--semantic-bad-bg)",
                      color: "var(--semantic-bad)",
                    }}
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || token.trim().length < 20}
                  className="btn-press btn-primary flex w-full items-center justify-center gap-2 py-2.5 text-sm font-medium cursor-pointer disabled:opacity-50"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} />}
                  {loading ? "Verifying token" : "Connect GitHub token"}
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
