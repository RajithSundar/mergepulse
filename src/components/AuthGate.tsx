"use client";

import Link from "next/link";
import { Github, Lock, Compass } from "lucide-react";

interface AuthGateProps {
  title: string;
  description: string;
}

export function AuthGate({ title, description }: AuthGateProps) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-14 sm:px-6 lg:py-20">
      <div
        className="relative overflow-hidden p-7 sm:p-10"
        style={{
          backgroundColor: "var(--bg-surface)",
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-panel)",
        }}
      >
        {/* Subtle underwater header wash */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-36 opacity-30"
          style={{
            backgroundImage: "url('/tank/backdrop-water.jpg')",
            backgroundSize: "cover",
            backgroundPosition: "center top",
            maskImage: "linear-gradient(to bottom, black 25%, transparent 100%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, black 25%, transparent 100%)",
          }}
          aria-hidden="true"
        />

        <div className="relative">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-full"
              style={{
                backgroundColor: "var(--accent-sun)",
                color: "var(--ink-on-accent)",
              }}
              aria-hidden="true"
            >
              <Lock className="h-5 w-5" strokeWidth={2} />
            </span>
            <span
              className="font-mono-num rounded-full px-3 py-1 text-xs font-medium"
              style={{
                backgroundColor: "var(--accent-cyan-soft)",
                color: "var(--accent-cyan)",
                border: "1px solid var(--border-hairline)",
              }}
            >
              Members-only tank access
            </span>
          </div>

          <h1
            className="font-display mt-5 text-3xl font-semibold tracking-tight sm:text-4xl"
            style={{ color: "var(--ink-primary)" }}
          >
            {title}
          </h1>
          <p
            className="mt-3 text-base leading-relaxed"
            style={{ color: "var(--ink-secondary)" }}
          >
            {description}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new CustomEvent("mergetank:open-auth"))
              }
              className="btn-press btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold cursor-pointer"
            >
              <Github className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              Sign in with GitHub
            </button>

            <Link
              href="/how-it-works"
              className="btn-press btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm font-medium"
            >
              <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              See how MergeTank works
            </Link>
          </div>

          <p className="mt-5 text-xs" style={{ color: "var(--ink-muted)" }}>
            Read-only GitHub OAuth (<code className="font-mono-num">read:user</code>{" "}
            scope only). Zero write permissions, zero private repo access, revocable in 1 click.
          </p>
        </div>
      </div>
    </div>
  );
}
