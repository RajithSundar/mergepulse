"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { ArrowLeft, ArrowRight, Check, Sparkles, X } from "lucide-react";

const STORAGE_NEVER_KEY = "mergetank_tour_never";
const STORAGE_MASCOT_HIDDEN_KEY = "mergetank_mascot_hidden";
const SESSION_LATER_KEY = "mergetank_tour_seen_session";
const SESSION_JUST_SIGNED_IN_KEY = "mergetank_just_signed_in_prompt";

interface MascotGuideProps {
  authenticated: boolean;
  userLogin?: string | null;
  totalRepos: number;
}

interface TourStep {
  id: string;
  target?: string; // matches [data-tour="<target>"]
  title: string;
  body: string;
  hint?: string;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

function AnimatedMascot({
  size = 88,
  hopKey = 0,
}: {
  size?: number;
  hopKey?: number;
}) {
  return (
    <div
      key={hopKey}
      className="mascot-talk-hop relative shrink-0 select-none"
      style={{ width: size, height: Math.round(size * 1.12) }}
      aria-hidden="true"
    >
      {/* Rising ambient underwater pixel bubbles */}
      <span
        className="mascot-bubble-1 pointer-events-none absolute -top-1 right-1 h-2 w-2"
        style={{
          backgroundColor: "var(--accent-sun-hi)",
          border: "1px solid var(--ink-outline)",
        }}
      />
      <span
        className="mascot-bubble-2 pointer-events-none absolute top-3 -left-1 h-1.5 w-1.5"
        style={{
          backgroundColor: "var(--ink-muted)",
          border: "1px solid var(--ink-outline)",
        }}
      />

      {/* Smooth swimming octopus mascot from our exact MergeTank logo */}
      <div className="mascot-swim-bob h-full w-full">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-mascot.png"
          alt="Octo, the MergeTank mascot"
          width={size}
          height={Math.round(size * 1.12)}
          className="h-full w-full object-contain"
          style={{ imageRendering: "auto" }}
        />
      </div>
    </div>
  );
}

export function MascotGuide({
  authenticated,
  userLogin,
  totalRepos,
}: MascotGuideProps) {
  const [promptOpen, setPromptOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [showFloatingPill, setShowFloatingPill] = useState(false);
  const [spotlight, setSpotlight] = useState<RectBox | null>(null);
  const [finishedPulse, setFinishedPulse] = useState(false);

  const steps = useMemo<TourStep[]>(() => {
    if (authenticated) {
      return [
        {
          id: "welcome",
          title: `Ahoy @${userLogin ?? "builder"}! I'm Octo`,
          body: "Welcome to MergeTank! Instead of guessing which open-source repos ignore pull requests, I rank live GitHub projects by real human PR merge velocity.",
          hint: "Click Next or press → to follow along",
        },
        {
          id: "tank",
          target: "tank-hero",
          title: "Your Personalized Living Tank",
          body: "Fast-merging repos float to the Sunlit Surface. Because you're signed in, I automatically learn your GitHub stack, bookmarks, and PRs — toggle 'For you' or 'Global top' anytime!",
        },
        {
          id: "dock",
          target: "tank-dock",
          title: "Click Any Orb for a Quick Overview",
          body: "Hover an orb to preview it down here, or click it to open a 6-factor ML velocity overview, 14-day merge sparkline, and 1-click Save or Inspect.",
        },
        {
          id: "directory",
          target: "directory-section",
          title: `Filter ${totalRepos}+ Active Repos & Bookmark`,
          body: "Search by language, turnaround speed, or good first issues. Click the bookmark icon on any repo to build your personal shortlist in Saved — it also teaches me your taste!",
        },
        {
          id: "nav",
          target: "nav-links",
          title: "Explore Similar Repos, Campuses & Activity",
          body: "Use Similar Repos to match your own repo's README & dependencies, browse 38+ University hubs, track your 16-week green bar in Activity, and claim a spot in The Founding Ten Hall of Fame!",
        },
        {
          id: "ready",
          title: "You're ready to dive in!",
          body: "Every time you sign in, MergeTank auto-syncs fresh repos and campus hubs for everyone. Pick a repo orb or jump into Similar Repos to ship your next merged PR!",
        },
      ];
    }

    return [
      {
        id: "welcome",
        title: "Ahoy! I'm Octo, your MergeTank guide",
        body: "Tired of opening pull requests that sit unreviewed for months? MergeTank ranks open-source GitHub repos by real human PR merge speed and external acceptance.",
        hint: "Click Next or press → to follow along",
      },
      {
        id: "tank",
        target: "tank-hero",
        title: "The Living Repo Aquarium",
        body: "Higher bubbles mean faster, friendlier maintainers! Green orbs float in the Sunlit Surface (highest velocity), pink in the Mid-Current, and ice-blue above the coral floor.",
      },
      {
        id: "dock",
        target: "tank-dock",
        title: "Click Any Floating Orb",
        body: "Click any pixel bubble to pop open a full velocity overview — 30-day human PRs, external merge rate, median review turnaround, and a 14-day merge cadence sparkline.",
      },
      {
        id: "unlock",
        target: "unlock-section",
        title: "What Unlocks When You Sign In",
        body: `Sign in with read-only GitHub OAuth to unlock all ${totalRepos}+ repos, your personalized 'For you' Tank, deep Similar Repo matching, 38+ university hubs, bookmarks, and the 16-week Activity leaderboard.`,
      },
      {
        id: "ready",
        title: "Ready to ship a PR that actually merges?",
        body: "You can explore the orbs right here or sign in with GitHub anytime to unlock your personalized tank!",
      },
    ];
  }, [authenticated, userLogin, totalRepos]);

  // Decide initial prompt / resident mascot state safely on client mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const neverShowPopup = window.localStorage.getItem(STORAGE_NEVER_KEY) === "1";
    const mascotHidden =
      window.localStorage.getItem(STORAGE_MASCOT_HIDDEN_KEY) === "1";
    const seenThisSession =
      window.sessionStorage.getItem(SESSION_LATER_KEY) === "1";
    const justSignedIn =
      window.sessionStorage.getItem(SESSION_JUST_SIGNED_IN_KEY) === "1";

    // Resident Octo lives in the right corner of the landing page unless explicitly hidden
    if (!mascotHidden) {
      setShowFloatingPill(true);
    }

    if (neverShowPopup) return;

    if (authenticated) {
      if (justSignedIn || !seenThisSession) {
        try {
          window.sessionStorage.removeItem(SESSION_JUST_SIGNED_IN_KEY);
        } catch {
          // ignore
        }
        const timer = setTimeout(() => setPromptOpen(true), 700);
        return () => clearTimeout(timer);
      }
    }
  }, [authenticated]);

  // Allow external trigger via custom event if user clicks "Take tour" anywhere
  useEffect(() => {
    const onStart = () => {
      setPromptOpen(false);
      setStepIndex(0);
      setTourActive(true);
    };
    window.addEventListener("mergetank:start-tour", onStart);
    return () => window.removeEventListener("mergetank:start-tour", onStart);
  }, []);

  const currentStep = steps[stepIndex] ?? steps[0];

  // Measure and smoothly scroll to the active tour target
  const measureSpotlight = useCallback(() => {
    if (!tourActive || !currentStep?.target) {
      setSpotlight(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(
      `[data-tour="${currentStep.target}"]`
    );
    if (!el) {
      setSpotlight(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    const pad = 8;
    setSpotlight({
      top: Math.max(8, rect.top - pad),
      left: Math.max(8, rect.left - pad),
      width: Math.min(window.innerWidth - 16, rect.width + pad * 2),
      height: Math.min(window.innerHeight - 16, rect.height + pad * 2),
    });
  }, [tourActive, currentStep]);

  useEffect(() => {
    if (!tourActive) {
      setSpotlight(null);
      return;
    }
    if (currentStep?.target) {
      const el = document.querySelector<HTMLElement>(
        `[data-tour="${currentStep.target}"]`
      );
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
    const t1 = setTimeout(measureSpotlight, 120);
    const t2 = setTimeout(measureSpotlight, 420);
    window.addEventListener("resize", measureSpotlight);
    window.addEventListener("scroll", measureSpotlight, { passive: true });
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener("resize", measureSpotlight);
      window.removeEventListener("scroll", measureSpotlight);
    };
  }, [tourActive, stepIndex, currentStep, measureSpotlight]);

  const handleNeverShow = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_NEVER_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setPromptOpen(false);
    setTourActive(false);
    // Keep resident Octo in the right corner unless explicitly dismissed
    setShowFloatingPill(true);
  }, []);

  const handleHideMascot = useCallback(() => {
    try {
      window.localStorage.setItem(STORAGE_MASCOT_HIDDEN_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setShowFloatingPill(false);
  }, []);

  const handleLater = useCallback(() => {
    try {
      window.sessionStorage.setItem(SESSION_LATER_KEY, "1");
    } catch {
      // ignore
    }
    setPromptOpen(false);
    setTourActive(false);
    setShowFloatingPill(true);
  }, []);

  const handleStartTour = useCallback(() => {
    setPromptOpen(false);
    setShowFloatingPill(false);
    setStepIndex(0);
    setTourActive(true);
  }, []);

  const handleFinishTour = useCallback(() => {
    setFinishedPulse(true);
    try {
      // Mark seen for this session only; popup still returns on future sign-ins unless "Never show again" was chosen
      window.sessionStorage.setItem(SESSION_LATER_KEY, "1");
    } catch {
      // ignore
    }
    setTimeout(() => {
      setFinishedPulse(false);
      setTourActive(false);
      setShowFloatingPill(true);
    }, 280);
  }, []);

  // Keyboard support during walkthrough (ArrowRight, ArrowLeft, Escape)
  useEffect(() => {
    if (!tourActive) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleLater();
      } else if (e.key === "ArrowRight") {
        if (stepIndex < steps.length - 1) setStepIndex((i) => i + 1);
        else handleFinishTour();
      } else if (e.key === "ArrowLeft" && stepIndex > 0) {
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tourActive, stepIndex, steps.length, handleLater, handleFinishTour]);

  const isLastStep = stepIndex === steps.length - 1;

  return (
    <>
      {/* 1. Nice Sign-In Walkthrough Invitation Popup (with Never Show Again) */}
      {promptOpen && !tourActive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mascot-prompt-title"
        >
          <button
            type="button"
            aria-label="Close walkthrough prompt"
            onClick={handleLater}
            className="modal-backdrop fixed inset-0 cursor-default"
          />
          <div className="modal-panel surface-card relative z-10 w-full max-w-md p-6">
            <button
              type="button"
              onClick={handleLater}
              aria-label="Close"
              className="btn-press hit-area-expand absolute right-4 top-4 p-1.5 cursor-pointer"
              style={{ color: "var(--ink-secondary)" }}
            >
              <X className="h-4 w-4" strokeWidth={2} />
            </button>

            <div className="flex items-center gap-4">
              <AnimatedMascot size={78} hopKey={1} />
              <div className="min-w-0">
                <span
                  className="font-pixel-head inline-block px-2 py-0.5 text-[9px]"
                  style={{
                    backgroundColor: "var(--accent-sun)",
                    color: "var(--ink-on-accent)",
                    border: "2px solid var(--ink-outline)",
                  }}
                >
                  OCTO GUIDE
                </span>
                <h2
                  id="mascot-prompt-title"
                  className="font-display mt-2 text-xl font-bold leading-snug"
                  style={{ color: "var(--ink-primary)" }}
                >
                  Want a quick tour of MergeTank?
                </h2>
              </div>
            </div>

            <p
              className="mt-3 text-sm leading-relaxed"
              style={{ color: "var(--ink-secondary)" }}
            >
              I can walk you through your personalized Tank, 6-factor velocity
              scores, deep Similar Repo matching, and bookmarks in 30 seconds.
            </p>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleNeverShow}
                className="btn-press text-xs font-medium underline cursor-pointer"
                style={{ color: "var(--ink-muted)" }}
              >
                Never show again
              </button>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleLater}
                  className="btn-press btn-secondary px-3.5 py-2 text-xs font-semibold cursor-pointer"
                >
                  Not now
                </button>
                <button
                  type="button"
                  onClick={handleStartTour}
                  className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  Start walkthrough
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Interactive Step-by-Step Mascot Walkthrough Overlay */}
      {tourActive && currentStep && (
        <div
          className="fixed inset-0 z-50 pointer-events-none"
          role="dialog"
          aria-modal="true"
          aria-label="MergeTank interactive mascot walkthrough"
        >
          {/* Dimmed focus-staging scrim */}
          <div
            className="modal-backdrop pointer-events-auto fixed inset-0"
            onClick={handleLater}
          />

          {/* Glowing Spotlight Frame around the active page section */}
          {spotlight && (
            <div
              className="mascot-spotlight pointer-events-none fixed left-0 top-0 z-10"
              style={{
                transform: `translate3d(${spotlight.left}px, ${spotlight.top}px, 0)`,
                width: spotlight.width,
                height: spotlight.height,
                backgroundColor: "transparent",
              }}
            />
          )}

          {/* Gliding Mascot + Speech Textbox Dock */}
          <div className="mascot-glide pointer-events-auto fixed inset-x-0 bottom-4 z-20 mx-auto flex max-w-2xl items-end gap-3 px-4 sm:bottom-7 sm:gap-4">
            <AnimatedMascot size={86} hopKey={stepIndex} />

            <div className="surface-card relative flex-1 p-5">
              {/* Pixel speech tail pointing left toward Octo */}
              <div
                aria-hidden="true"
                className="hidden sm:block absolute -left-2.5 bottom-7 h-4 w-4 rotate-45"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderLeft: "2px solid var(--border-strong)",
                  borderBottom: "2px solid var(--border-strong)",
                }}
              />

              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span
                    className="font-pixel-head px-2 py-0.5 text-[9px]"
                    style={{
                      backgroundColor: "var(--accent-sun)",
                      color: "var(--ink-on-accent)",
                      border: "2px solid var(--ink-outline)",
                    }}
                  >
                    STEP {stepIndex + 1} / {steps.length}
                  </span>
                  <div className="flex items-center gap-1" aria-hidden="true">
                    {steps.map((s, idx) => (
                      <span
                        key={s.id}
                        className="h-2 w-2"
                        style={{
                          backgroundColor:
                            idx <= stepIndex
                              ? "var(--accent-sun-hi)"
                              : "var(--bg-inset)",
                          border: "1px solid var(--ink-outline)",
                        }}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNeverShow}
                  aria-label="Skip walkthrough and never show again"
                  className="btn-press hit-area-expand text-[11px] font-medium cursor-pointer"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Skip tour
                </button>
              </div>

              <div key={currentStep.id} className="mask-wipe-in mt-3">
                <h3
                  className="font-display text-lg font-bold leading-snug sm:text-xl"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {currentStep.title}
                </h3>
                <p
                  className="mt-1.5 text-sm leading-relaxed"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {currentStep.body}
                </p>
                {currentStep.hint && (
                  <p
                    className="mt-2 font-mono-num text-[11px]"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    {currentStep.hint}
                  </p>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                  disabled={stepIndex === 0}
                  className="btn-press btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-40"
                >
                  <ArrowLeft className="h-3.5 w-3.5" strokeWidth={2} />
                  Back
                </button>

                {isLastStep ? (
                  <div className="flex items-center gap-2">
                    {!authenticated && (
                      <button
                        type="button"
                        onClick={() => {
                          handleFinishTour();
                          window.dispatchEvent(
                            new CustomEvent("mergetank:open-auth")
                          );
                        }}
                        className="btn-press btn-secondary px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        Sign in with GitHub
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleFinishTour}
                      className={`btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold cursor-pointer ${finishedPulse ? "confirm-pulse" : ""}`}
                    >
                      <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                      Finish tour
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setStepIndex((i) => Math.min(steps.length - 1, i + 1))
                    }
                    className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold cursor-pointer"
                  >
                    Next
                    <ArrowRight className="h-3.5 w-3.5" strokeWidth={2} />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Resident Animated Octo living cleanly in the bottom-right corner */}
      {showFloatingPill && !promptOpen && !tourActive && (
        <div
          className="fixed bottom-16 right-3 z-30 flex items-end gap-1.5 md:bottom-3 md:right-3"
          aria-label="Octo walkthrough mascot"
        >
          <div className="mb-2 flex items-center gap-1">
            <button
              type="button"
              onClick={handleStartTour}
              className="btn-press surface-card px-2.5 py-1 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--ink-primary)" }}
            >
              Tour with Octo
            </button>
            <button
              type="button"
              onClick={handleHideMascot}
              aria-label="Hide Octo mascot"
              title="Hide Octo"
              className="btn-press hit-area-expand surface-card p-1 cursor-pointer"
              style={{ color: "var(--ink-muted)" }}
            >
              <X className="h-3 w-3" strokeWidth={2} />
            </button>
          </div>
          <button
            type="button"
            onClick={handleStartTour}
            aria-label="Click Octo to start the MergeTank walkthrough"
            className="btn-press cursor-pointer bg-transparent p-0 focus-visible:outline-2"
          >
            <AnimatedMascot size={62} hopKey={0} />
          </button>
        </div>
      )}
    </>
  );
}
