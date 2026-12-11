"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import {
  Compass,
  GitCompareArrows,
  GraduationCap,
  Flame,
  Github,
  Bookmark,
  RefreshCw,
} from "lucide-react";
import type { PublicUser } from "@/lib/auth";
import { fetchCachedJson } from "@/lib/client-cache";
import { InspectModal } from "./InspectModal";
import { AuthModal } from "./AuthModal";

export function Navbar() {
  const pathname = usePathname();
  const [inspectOpen, setInspectOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [oauthConfigured, setOauthConfigured] = useState(false);
  const [autoSyncing, setAutoSyncing] = useState(false);

  useEffect(() => {
    let active = true;
    fetchCachedJson<{
      user?: PublicUser | null;
      isAdmin?: boolean;
      oauthConfigured?: boolean;
    }>("/api/auth/me", 15_000)
      .then((data) => {
        if (!active || !data) return;
        setUser(data.user ?? null);
        setIsAdmin(Boolean(data.isAdmin));
        setOauthConfigured(Boolean(data.oauthConfigured));
      })
      .catch(() => {});
    const onOpenAuth = () => setAuthOpen(true);
    window.addEventListener("mergetank:open-auth", onOpenAuth);
    return () => {
      active = false;
      window.removeEventListener("mergetank:open-auth", onOpenAuth);
    };
  }, []);

  // On sign-in (?justSignedIn=1): sync global + university repos & activity, then hard-refresh the tab
  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.searchParams.get("justSignedIn") !== "1") return;

    url.searchParams.delete("justSignedIn");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    try {
      window.sessionStorage.removeItem("mergetank_tour_seen_session");
      window.sessionStorage.setItem("mergetank_just_signed_in_prompt", "1");
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    setAutoSyncing(true);

    Promise.allSettled([
      fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 20, mode: "auto" }),
        signal: AbortSignal.timeout(45_000),
      }),
      fetch("/api/activity/sync", {
        method: "POST",
        signal: AbortSignal.timeout(30_000),
      }),
      fetch("/api/profile/learn", {
        method: "POST",
        signal: AbortSignal.timeout(20_000),
      }),
    ]).finally(() => {
      if (cancelled) return;
      setAutoSyncing(false);
      // Hard-refresh the tab so all freshly synced repos, university hubs, and session state render immediately
      window.location.reload();
    });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <header
        className="sticky top-0 z-30 w-full border-b-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--ink-outline)",
          boxShadow: "0 4px 0 rgba(7, 12, 28, 0.5)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-7">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-base font-semibold tracking-tight"
              style={{ color: "var(--ink-primary)" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo-mascot.png"
                alt="MergeTank logo"
                width={40}
                height={46}
                className="h-11 w-10 object-contain"
                style={{ imageRendering: "auto" }}
              />
              <span
                className="font-pixel-head whitespace-nowrap shrink-0 text-xs sm:text-sm"
                style={{ color: "var(--accent-coral)" }}
              >
                MERGETANK
              </span>
            </Link>

            <nav data-tour="nav-links" aria-label="Primary" className="hidden items-center gap-5 md:flex">
              <Link
                href="/how-it-works"
                className="text-sm font-medium transition-colors duration-150"
                style={{
                  color: pathname.startsWith("/how-it-works")
                    ? "var(--accent-sun)"
                    : "var(--ink-secondary)",
                }}
              >
                How it works
              </Link>
              {user && (
                <>
                  <Link
                    href="/#directory"
                    className="text-sm font-medium transition-colors duration-150"
                    style={{
                      color:
                        pathname === "/"
                          ? "var(--ink-primary)"
                          : "var(--ink-secondary)",
                    }}
                  >
                    Tank Index
                  </Link>
                  <Link
                    href="/similar"
                    className="text-sm font-medium transition-colors duration-150"
                    style={{
                      color: pathname.startsWith("/similar")
                        ? "var(--accent-cyan)"
                        : "var(--ink-secondary)",
                    }}
                  >
                    Similar Repos
                  </Link>
                  <Link
                    href="/universities"
                    className="text-sm font-medium transition-colors duration-150"
                    style={{
                      color: pathname.startsWith("/universities")
                        ? "var(--accent-cyan)"
                        : "var(--ink-secondary)",
                    }}
                  >
                    Universities
                  </Link>
                  <Link
                    href="/saved"
                    className="text-sm font-medium transition-colors duration-150"
                    style={{
                      color: pathname.startsWith("/saved")
                        ? "var(--accent-gold)"
                        : "var(--ink-secondary)",
                    }}
                  >
                    Saved
                  </Link>
                  <Link
                    href="/activity"
                    className="text-sm font-medium transition-colors duration-150"
                    style={{
                      color: pathname.startsWith("/activity")
                        ? "var(--accent-cyan)"
                        : "var(--ink-secondary)",
                    }}
                  >
                    Activity
                  </Link>
                  <Link
                    href="/hall-of-fame"
                    className="text-sm font-medium transition-colors duration-150"
                    style={{
                      color: pathname.startsWith("/hall-of-fame")
                        ? "var(--accent-sun)"
                        : "var(--ink-secondary)",
                    }}
                  >
                    Hall of Fame
                  </Link>
                </>
              )}
              {isAdmin && (
                <Link
                  href="/admin/moderation"
                  className="text-sm font-medium transition-colors duration-150"
                  style={{
                    color: pathname.startsWith("/admin")
                      ? "var(--accent-sun)"
                      : "var(--accent-coral)",
                  }}
                >
                  Moderation
                </Link>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {autoSyncing && (
              <span
                role="status"
                className="hidden items-center gap-1.5 px-2.5 py-1 text-xs font-medium sm:inline-flex"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  color: "var(--accent-sun-hi)",
                  border: "2px solid var(--ink-outline)",
                }}
              >
                <RefreshCw className="h-3 w-3 animate-spin" aria-hidden="true" />
                Syncing…
              </span>
            )}
            {user && (
              <button
                type="button"
                onClick={() => setInspectOpen(true)}
                className="btn-press btn-secondary hidden px-4 py-2 text-sm font-medium cursor-pointer sm:inline-flex"
              >
                Inspect repo
              </button>
            )}

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="btn-press btn-primary inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold cursor-pointer"
            >
              {user ? (
                <>
                  {user.avatarUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={user.avatarUrl}
                      alt=""
                      className="h-4 w-4 rounded-full"
                    />
                  )}
                  <span className="max-w-[110px] truncate font-mono-num text-xs">
                    @{user.login}
                  </span>
                </>
              ) : (
                <>
                  <Github className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  <span>Sign in</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar (< md) */}
      <nav
        aria-label="Mobile navigation"
        className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-30 border-t md:hidden"
        style={{
          backgroundColor: "rgba(10, 35, 107, 0.94)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          borderColor: "var(--border-hairline)",
        }}
      >
        <div className="grid grid-cols-5">
          <Link
            href="/"
            className="btn-press flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium"
            style={{
              color: pathname === "/" ? "var(--accent-sun)" : "var(--ink-muted)",
            }}
          >
            <Compass className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Tank</span>
          </Link>

          <Link
            href={user ? "/similar" : "/how-it-works"}
            className="btn-press flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium"
            style={{
              color:
                pathname.startsWith("/similar") ||
                pathname.startsWith("/how-it-works")
                  ? "var(--accent-cyan)"
                  : "var(--ink-muted)",
            }}
          >
            <GitCompareArrows className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>{user ? "Similar" : "Guide"}</span>
          </Link>

          <Link
            href={user ? "/saved" : "/universities"}
            className="btn-press flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium"
            style={{
              color:
                pathname.startsWith("/saved") ||
                pathname.startsWith("/universities")
                  ? "var(--accent-gold)"
                  : "var(--ink-muted)",
            }}
          >
            {user ? (
              <Bookmark className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <GraduationCap className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{user ? "Saved" : "Campuses"}</span>
          </Link>

          <Link
            href="/activity"
            className="btn-press flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium"
            style={{
              color: pathname.startsWith("/activity")
                ? "var(--accent-cyan)"
                : "var(--ink-muted)",
            }}
          >
            <Flame className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span>Activity</span>
          </Link>

          <button
            type="button"
            onClick={() => setAuthOpen(true)}
            className="btn-press flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer"
            style={{
              color: user ? "var(--accent-sun)" : "var(--ink-secondary)",
            }}
          >
            <Github className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <span className="max-w-[58px] truncate">
              {user ? user.login : "Sign in"}
            </span>
          </button>
        </div>
      </nav>

      {inspectOpen && <InspectModal onClose={() => setInspectOpen(false)} />}
      {authOpen && (
        <AuthModal
          user={user}
          oauthConfigured={oauthConfigured}
          onClose={() => setAuthOpen(false)}
          onAuthChange={setUser}
        />
      )}
    </>
  );
}
