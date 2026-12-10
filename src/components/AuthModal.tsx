"use client";

import { useState, useEffect } from "react";
import { X, LogOut, Github } from "lucide-react";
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
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <button
        type="button"
        aria-label="Close sign in dialog"
        onClick={onClose}
        className="fixed inset-0 cursor-default"
        style={{ backgroundColor: "rgba(4, 14, 24, 0.62)" }}
      />
      <div
        className="sheet-panel sm:modal-panel relative z-10 w-full max-w-md rounded-t-2xl p-6 sm:rounded-2xl"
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
                  @{user.login}
                </p>
              </div>
            </div>

            <p className="text-sm" style={{ color: "var(--ink-secondary)" }}>
              Signing out revokes your MergeTank OAuth grant on GitHub and clears your encrypted session cookie.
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
            <p className="text-sm leading-relaxed" style={{ color: "var(--ink-secondary)" }}>
              Sign in with GitHub (read-only) to sync live repositories, inspect any repo on demand, or flag projects for your university hub.
            </p>

            {oauthConfigured ? (
              <div className="space-y-3">
                <a
                  href="/api/auth/github"
                  className="btn-press btn-primary flex w-full items-center justify-center gap-2.5 py-3 text-sm font-medium"
                >
                  <Github className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Continue with GitHub
                </a>
                <p
                  className="text-center text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  By signing in, you agree to our{" "}
                  <a href="/terms" className="underline" style={{ color: "var(--ink-secondary)" }}>
                    Terms
                  </a>{" "}
                  and{" "}
                  <a href="/privacy" className="underline" style={{ color: "var(--ink-secondary)" }}>
                    Privacy Policy
                  </a>
                  .
                </p>
              </div>
            ) : (
              <p
                className="rounded-xl p-3.5 text-xs leading-relaxed"
                style={{
                  backgroundColor: "var(--bg-canvas)",
                  border: "1px solid var(--border-hairline)",
                  color: "var(--ink-secondary)",
                }}
              >
                GitHub OAuth is not configured on this environment yet. Add{" "}
                <code className="font-mono-num">GITHUB_CLIENT_ID</code> and{" "}
                <code className="font-mono-num">GITHUB_CLIENT_SECRET</code> to enable sign-in.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
