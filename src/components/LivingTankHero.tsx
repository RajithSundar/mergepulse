"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, Github, Sparkles } from "lucide-react";
import type { RepoListItem } from "@/lib/queries";
import { formatCompactNumber, formatMergeDuration } from "@/lib/metrics";
import { trackRepoClick } from "@/lib/track-client";

interface LivingTankHeroProps {
  repos: RepoListItem[];
  authenticated: boolean;
  totalRepos: number;
  totalMerged30d: number;
}

interface BubbleSlot {
  xPct: number;
  yPct: number;
  sizePx: number;
  img: string;
  durationSec: number;
  delaySec: number;
  zone: "Sunlit Surface" | "Mid-Current" | "Reef Floor";
}

// Carefully composed non-overlapping coordinates stratified by merge velocity depth
const BUBBLE_SLOTS: BubbleSlot[] = [
  // Sunlit Surface (top 4 — highest velocity / most active)
  { xPct: 16, yPct: 24, sizePx: 118, img: "/tank/bubble-sun-1.png", durationSec: 5.8, delaySec: 0, zone: "Sunlit Surface" },
  { xPct: 38, yPct: 19, sizePx: 126, img: "/tank/bubble-sun-2.png", durationSec: 6.4, delaySec: 0.7, zone: "Sunlit Surface" },
  { xPct: 62, yPct: 21, sizePx: 122, img: "/tank/bubble-sun-3.png", durationSec: 5.5, delaySec: 1.2, zone: "Sunlit Surface" },
  { xPct: 83, yPct: 26, sizePx: 114, img: "/tank/bubble-sun-1.png", durationSec: 6.2, delaySec: 0.4, zone: "Sunlit Surface" },

  // Mid-Current (next 4 — strong active repos)
  { xPct: 11, yPct: 48, sizePx: 96, img: "/tank/bubble-sun-2.png", durationSec: 6.8, delaySec: 1.5, zone: "Mid-Current" },
  { xPct: 31, yPct: 44, sizePx: 102, img: "/tank/bubble-deep-1.png", durationSec: 5.9, delaySec: 0.3, zone: "Mid-Current" },
  { xPct: 55, yPct: 46, sizePx: 98, img: "/tank/bubble-sun-3.png", durationSec: 6.6, delaySec: 1.8, zone: "Mid-Current" },
  { xPct: 77, yPct: 49, sizePx: 94, img: "/tank/bubble-deep-2.png", durationSec: 6.1, delaySec: 0.9, zone: "Mid-Current" },

  // Reef Floor (next 4 — rising / steady repos near coral)
  { xPct: 21, yPct: 68, sizePx: 82, img: "/tank/bubble-deep-3.png", durationSec: 7.2, delaySec: 0.6, zone: "Reef Floor" },
  { xPct: 44, yPct: 66, sizePx: 86, img: "/tank/bubble-deep-1.png", durationSec: 6.7, delaySec: 1.4, zone: "Reef Floor" },
  { xPct: 67, yPct: 69, sizePx: 84, img: "/tank/bubble-deep-2.png", durationSec: 7.0, delaySec: 0.2, zone: "Reef Floor" },
  { xPct: 87, yPct: 67, sizePx: 80, img: "/tank/bubble-deep-3.png", durationSec: 6.5, delaySec: 1.1, zone: "Reef Floor" },
];

export function LivingTankHero({
  repos,
  authenticated,
  totalRepos,
  totalMerged30d,
}: LivingTankHeroProps) {
  const tankRepos = repos.slice(0, BUBBLE_SLOTS.length);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const activeRepo = tankRepos[selectedIndex] ?? null;
  const activeSlot = BUBBLE_SLOTS[selectedIndex] ?? BUBBLE_SLOTS[0];

  return (
    <section
      aria-label="MergeTank living repository aquarium"
      className="relative w-full overflow-hidden border-b"
      style={{ borderColor: "var(--border-hairline)" }}
    >
      {/* Full-bleed hand-painted underwater backdrop */}
      <div
        className="relative min-h-[680px] w-full lg:min-h-[760px]"
        style={{
          backgroundImage: "url('/tank/backdrop-full.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center 35%",
        }}
      >
        {/* Atmospheric top & bottom scrims for crisp readability */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(7, 26, 41, 0.72) 0%, rgba(7, 26, 41, 0.14) 28%, rgba(7, 26, 41, 0.12) 68%, rgba(7, 26, 41, 0.94) 100%)",
          }}
          aria-hidden="true"
        />

        {/* Animated hand-painted sea creatures swimming behind bubbles */}
        <div
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
          aria-hidden="true"
        >
          {/* School of blue fish in sunlit upper water */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/school-fish.png"
            alt=""
            className="tank-creature-rtl absolute top-[18%] left-0 w-36 opacity-80 sm:w-48"
            style={{ animationDuration: "38s", animationDelay: "-8s" }}
          />

          {/* Golden reef fish pair cruising mid-upper current */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/gold-fish.png"
            alt=""
            className="tank-creature-ltr absolute top-[34%] left-0 w-24 opacity-85 sm:w-32"
            style={{ animationDuration: "31s", animationDelay: "-14s" }}
          />

          {/* Manta ray gliding through mid-water */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/manta-ray.png"
            alt=""
            className="tank-creature-rtl absolute top-[44%] left-0 w-40 opacity-85 sm:w-56"
            style={{ animationDuration: "46s", animationDelay: "-22s" }}
          />

          {/* Sea turtle cruising near the lower reef */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/sea-turtle.png"
            alt=""
            className="tank-creature-ltr absolute top-[62%] left-0 w-28 opacity-85 sm:w-40"
            style={{ animationDuration: "52s", animationDelay: "-6s" }}
          />

          {/* Coral reef seafloor foreground */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/reef-floor.png"
            alt=""
            className="absolute bottom-0 left-0 right-0 w-full max-h-[220px] object-cover object-bottom opacity-95"
          />

          {/* Coral octopus resting gently on the right reef */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/octopus.png"
            alt=""
            className="tank-octopus absolute bottom-4 right-[6%] w-24 opacity-95 sm:w-36"
          />
        </div>

        {/* Top editorial overlay bar */}
        <div className="relative z-10 mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <h1
                className="font-display text-3xl font-semibold leading-[1.06] tracking-[-0.03em] sm:text-5xl"
                style={{
                  color: "var(--ink-primary)",
                  textShadow: "0 2px 18px rgba(7, 26, 41, 0.7)",
                }}
              >
                Where active repos rise to the surface
              </h1>
              <p
                className="mt-2.5 text-sm leading-relaxed sm:text-base"
                style={{
                  color: "var(--ink-secondary)",
                  textShadow: "0 1px 10px rgba(7, 26, 41, 0.85)",
                }}
              >
                Live open-source repositories ranked by human PR velocity.
                Fast-merging repos float near the sunlit surface; rising projects
                drift above the coral floor.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {authenticated ? (
                <>
                  <Link
                    href="/similar"
                    className="btn-press btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold"
                  >
                    <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Find similar repos
                  </Link>
                  <Link
                    href="/#directory"
                    className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium"
                  >
                    Browse all {totalRepos}
                  </Link>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("mergetank:open-auth"))
                    }
                    className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold cursor-pointer"
                  >
                    <Github className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Sign in to dive in
                  </button>
                  <Link
                    href="/how-it-works"
                    className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium"
                  >
                    <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    How it works
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Depth-stratified floating repo bubbles (Desktop & Tablet interactive tank) */}
        <div className="relative z-10 mx-auto mt-2 hidden h-[470px] max-w-[1320px] px-4 sm:block sm:px-6 lg:h-[520px] lg:px-8">
          {/* Subtle depth zone labels on far left */}
          <div
            className="pointer-events-none absolute left-4 top-[18%] hidden flex-col gap-28 font-mono-num text-[11px] xl:flex"
            style={{ color: "rgba(238, 248, 252, 0.65)" }}
            aria-hidden="true"
          >
            <span>0m · Surface</span>
            <span>20m · Mid-current</span>
            <span>45m · Reef floor</span>
          </div>

          {tankRepos.map((repo, idx) => {
            const slot = BUBBLE_SLOTS[idx];
            if (!slot) return null;
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={repo.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
                aria-label={`${repo.fullName} — Velocity score ${repo.velocityScore}, ${repo.mergedPrs30d} human PRs merged in 30 days`}
                className="tank-bubble-bob group absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-2"
                style={{
                  left: `${slot.xPct}%`,
                  top: `${slot.yPct}%`,
                  width: `${slot.sizePx}px`,
                  height: `${slot.sizePx}px`,
                  animationDuration: `${slot.durationSec}s`,
                  animationDelay: `${slot.delaySec}s`,
                }}
              >
                {/* Hand-painted iridescent glass bubble */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slot.img}
                  alt=""
                  className="pointer-events-none h-full w-full object-contain transition-transform duration-150 group-hover:scale-105"
                  style={{
                    filter: isSelected
                      ? "drop-shadow(0 0 18px rgba(245, 201, 107, 0.7))"
                      : "drop-shadow(0 6px 14px rgba(5, 18, 29, 0.45))",
                  }}
                />
                {/* Crisp repo label & velocity score inside bubble */}
                <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2.5 text-center">
                  <span
                    className="font-mono-num text-sm font-bold leading-none sm:text-base"
                    style={{
                      color: "var(--ink-on-accent)",
                      textShadow: "0 1px 6px rgba(255, 255, 255, 0.85)",
                    }}
                  >
                    {repo.velocityScore}
                  </span>
                  <span
                    className="mt-1 max-w-full truncate text-[11px] font-semibold leading-tight"
                    style={{
                      color: "var(--ink-on-accent)",
                      textShadow: "0 1px 6px rgba(255, 255, 255, 0.9)",
                    }}
                  >
                    {repo.name}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile bubble chips (< sm) so mobile users can tap every surfaced repo cleanly */}
        <div className="relative z-10 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:hidden">
          {tankRepos.slice(0, 8).map((repo, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={repo.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="btn-press flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? "var(--accent-sun)"
                    : "var(--bg-surface-glass)",
                  color: isSelected
                    ? "var(--ink-on-accent)"
                    : "var(--ink-primary)",
                  border: "1px solid var(--border-strong)",
                }}
              >
                <span className="font-mono-num">{repo.velocityScore}</span>
                <span>{repo.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Repo Sea-Glass Inspector Dock at bottom of tank */}
        {activeRepo && (
          <div className="relative z-20 mx-auto max-w-[1320px] px-4 pb-6 pt-4 sm:px-6 lg:px-8 lg:pb-8">
            <div className="glass-panel flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6 sm:py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-semibold"
                    style={{
                      backgroundColor:
                        activeSlot.zone === "Sunlit Surface"
                          ? "var(--accent-sun)"
                          : "var(--accent-cyan-soft)",
                      color:
                        activeSlot.zone === "Sunlit Surface"
                          ? "var(--ink-on-accent)"
                          : "var(--accent-cyan)",
                    }}
                  >
                    {activeSlot.zone}
                  </span>
                  <span
                    className="font-display truncate text-base font-semibold sm:text-lg"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    {activeRepo.fullName}
                  </span>
                  {activeRepo.primaryLanguage && (
                    <span
                      className="rounded-md px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--ink-secondary)",
                      }}
                    >
                      {activeRepo.primaryLanguage}
                    </span>
                  )}
                </div>

                {activeRepo.description && (
                  <p
                    className="mt-1 line-clamp-1 text-xs sm:text-sm"
                    style={{ color: "var(--ink-secondary)" }}
                  >
                    {activeRepo.description}
                  </p>
                )}

                <div
                  className="mt-2 flex flex-wrap items-center gap-4 font-mono-num text-xs"
                  style={{ color: "var(--ink-muted)" }}
                >
                  <span>
                    Score{" "}
                    <strong style={{ color: "var(--accent-sun)" }}>
                      {activeRepo.velocityScore}
                    </strong>
                  </span>
                  <span>
                    <strong style={{ color: "var(--ink-primary)" }}>
                      {activeRepo.mergedPrs30d}
                    </strong>{" "}
                    human PRs (30d)
                  </span>
                  <span>
                    Median{" "}
                    <strong style={{ color: "var(--accent-cyan)" }}>
                      {formatMergeDuration(activeRepo.medianMergeHours)}
                    </strong>
                  </span>
                  <span>{formatCompactNumber(activeRepo.stars)} stars</span>
                  <span className="hidden md:inline">
                    Tank total: {formatCompactNumber(totalMerged30d)} merges across{" "}
                    {totalRepos} repos
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                {authenticated ? (
                  <>
                    <Link
                      href={`/repo/${activeRepo.owner}/${activeRepo.name}`}
                      className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold sm:text-sm"
                    >
                      Inspect repo
                    </Link>
                    <a
                      href={activeRepo.htmlUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackRepoClick(activeRepo.fullName)}
                      className="btn-press btn-secondary inline-flex items-center gap-1 px-4 py-2 text-xs font-medium sm:text-sm"
                    >
                      GitHub
                      <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      window.dispatchEvent(new CustomEvent("mergetank:open-auth"))
                    }
                    className="btn-press btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold cursor-pointer sm:text-sm"
                  >
                    <Github className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                    Sign in to explore repo
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
