"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Compass, GitCompareArrows, Github } from "lucide-react";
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
  durationSec: number;
  delaySec: number;
  zone: "Sunlit Surface" | "Mid-Current" | "Reef Floor";
}

const BUBBLE_SLOTS: BubbleSlot[] = [
  // Sunlit Surface (top 4 — Merge Green ASCII orbs)
  { xPct: 16, yPct: 22, durationSec: 5.4, delaySec: 0, zone: "Sunlit Surface" },
  { xPct: 39, yPct: 17, durationSec: 6.1, delaySec: 0.7, zone: "Sunlit Surface" },
  { xPct: 62, yPct: 20, durationSec: 5.2, delaySec: 1.2, zone: "Sunlit Surface" },
  { xPct: 84, yPct: 24, durationSec: 5.9, delaySec: 0.4, zone: "Sunlit Surface" },

  // Mid-Current (next 4 — Hot Pink ASCII orbs)
  { xPct: 12, yPct: 49, durationSec: 6.4, delaySec: 1.5, zone: "Mid-Current" },
  { xPct: 33, yPct: 45, durationSec: 5.6, delaySec: 0.3, zone: "Mid-Current" },
  { xPct: 56, yPct: 47, durationSec: 6.2, delaySec: 1.8, zone: "Mid-Current" },
  { xPct: 79, yPct: 50, durationSec: 5.8, delaySec: 0.9, zone: "Mid-Current" },

  // Reef Floor (next 4 — Ice-White ASCII orbs)
  { xPct: 22, yPct: 74, durationSec: 6.8, delaySec: 0.6, zone: "Reef Floor" },
  { xPct: 45, yPct: 72, durationSec: 6.3, delaySec: 1.4, zone: "Reef Floor" },
  { xPct: 68, yPct: 75, durationSec: 6.6, delaySec: 0.2, zone: "Reef Floor" },
  { xPct: 88, yPct: 73, durationSec: 6.1, delaySec: 1.1, zone: "Reef Floor" },
];

// Multi-frame ASCII marine sprites
const ASCII_MANTA: string[][] = [
  [
    "      _..--.._      ",
    "   .-'  /  \\  '-.   ",
    " <'====( () )====>~~",
    "   '-.__\\  /__.-'   ",
    "         ''         ",
  ],
  [
    "        .--.        ",
    "   _.--' /\\ '--._   ",
    " <'====( () )====>~-",
    "    `-.  \\/  .-'    ",
    "       `'--'`       ",
  ],
];

const ASCII_TURTLE: string[][] = [
  [
    "    ___     ",
    "  /#####\\   ",
    "~|#######|>o",
    "  \\_____/   ",
    "  /     \\   ",
  ],
  [
    "    ___     ",
    "  /#####\\   ",
    "-|#######|>o",
    "  \\_____/   ",
    "   \\   /    ",
  ],
];

const ASCII_JELLY: string[][] = [
  [
    "  .---.  ",
    " ( o o ) ",
    "  )   (  ",
    " / | | \\ ",
    " ~ ~ ~ ~ ",
  ],
  [
    "  .---.  ",
    " ( o o ) ",
    "  (   )  ",
    " | / \\ | ",
    "  ~ ~ ~  ",
  ],
];

const ASCII_OCTOPUS: string[][] = [
  [
    "    .---.    ",
    "   ( o o )   ",
    "  /|  v  |\\  ",
    " ~/ /| |\\ \\~ ",
    " ~ / | | \\ ~ ",
  ],
  [
    "    .---.    ",
    "   ( o o )   ",
    "  /|  v  |\\  ",
    " ~\\ \\| |/ /~ ",
    "  ~\\ | | /~  ",
  ],
];

const ASCII_SCHOOL_RTL: string[][] = [
  [
    "  <'))><    <><   ",
    "<><    <'))><  <><",
    "    <><   <'))><  ",
  ],
  [
    " <'))><   <><     ",
    " <><  <'))><   <><",
    "   <><    <'))><  ",
  ],
];

const ASCII_SCHOOL_LTR: string[][] = [
  [
    "   ><>    ><(('>  ",
    "><>  ><(('>    ><>",
    "  ><(('>   ><>    ",
  ],
  [
    "     ><>   ><(('> ",
    "><>   ><(('>  ><> ",
    "  ><(('>    ><>   ",
  ],
];

/**
 * Living 60fps ASCII Aquarium Canvas:
 * Renders animated multi-frame ASCII sea creatures, swaying kelp forest,
 * caustic light beams, and 44 rising ASCII bubbles over the hand-painted backdrop.
 */
function AsciiTankCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const bubbles = Array.from({ length: 44 }, (_, i) => ({
      xFrac: ((i * 29 + 7) % 98) / 100 + 0.01,
      yOffset: ((i * 47 + 13) % 100) / 100,
      speed: 0.025 + (i % 5) * 0.009,
      wobbleAmp: 5 + (i % 4) * 3,
      wobbleFreq: 1.1 + (i % 3) * 0.6,
      glyph: i % 5 === 0 ? "O" : i % 3 === 0 ? "o" : i % 2 === 0 ? "°" : "◌",
      size: 11 + (i % 4) * 3,
      color:
        i % 4 === 0
          ? "rgba(94, 240, 111, 0.72)"
          : i % 3 === 0
            ? "rgba(255, 115, 165, 0.7)"
            : "rgba(247, 249, 252, 0.58)",
    }));

    const kelpStalks = Array.from({ length: 18 }, (_, i) => ({
      xFrac: 0.03 + i * 0.055 + ((i * 7) % 3) * 0.008,
      heightRows: 4 + (i % 4),
      phase: i * 0.75,
      color:
        i % 4 === 0
          ? "rgba(255, 115, 165, 0.62)"
          : "rgba(94, 240, 111, 0.56)",
    }));

    let width = 0;
    let height = 0;
    let rafId = 0;
    const startTime = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const drawAscii = (
      lines: string[],
      x: number,
      y: number,
      fontSize: number,
      color: string
    ) => {
      ctx.save();
      ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
      ctx.fillStyle = color;
      ctx.textBaseline = "top";
      const lineH = fontSize * 1.15;
      for (let i = 0; i < lines.length; i++) {
        ctx.fillText(lines[i], x, y + i * lineH);
      }
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const t = reducedMotion ? 10 : (now - startTime) / 1000;
      const frame2 = Math.floor(t * 2.2) % 2;
      const frameSlow = Math.floor(t * 1.4) % 2;

      ctx.clearRect(0, 0, width, height);

      // 1. Rising ASCII bubbles (dense, lively)
      for (const b of bubbles) {
        const prog = (b.yOffset + t * b.speed) % 1;
        const y = height * (1 - prog);
        const x =
          width * b.xFrac +
          Math.sin(t * b.wobbleFreq + b.yOffset * 10) * b.wobbleAmp;
        ctx.save();
        ctx.font = `600 ${b.size}px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = b.color;
        ctx.fillText(b.glyph, x, y);
        ctx.restore();
      }

      // 2. Swaying ASCII kelp & coral along the ocean floor
      for (const stalk of kelpStalks) {
        const baseX = width * stalk.xFrac;
        const baseY = height - 105;
        ctx.save();
        ctx.font = `700 13px "JetBrains Mono", ui-monospace, monospace`;
        ctx.fillStyle = stalk.color;
        for (let r = 0; r < stalk.heightRows; r++) {
          const sway = Math.sin(t * 1.8 + stalk.phase + r * 0.65) > 0;
          const ch = r === stalk.heightRows - 1 ? "*" : sway ? "(" : ")";
          ctx.fillText(ch, baseX + (sway ? 2 : -2), baseY - r * 14);
        }
        ctx.restore();
      }

      // 3. School of fish #1 (RTL upper sunlit current)
      const s1Span = width + 220;
      const s1X = width + 80 - ((t * 46 + width * 0.25) % s1Span);
      const s1Y = height * 0.16 + Math.sin(t * 1.2) * 8;
      drawAscii(ASCII_SCHOOL_RTL[frame2], s1X, s1Y, 13, "rgba(247, 249, 252, 0.85)");

      // 4. School of fish #2 (LTR mid-upper current, Hot Pink)
      const s2Span = width + 220;
      const s2X = -180 + ((t * 52 + width * 0.6) % s2Span);
      const s2Y = height * 0.34 + Math.cos(t * 1.4) * 10;
      drawAscii(ASCII_SCHOOL_LTR[frame2], s2X, s2Y, 13, "rgba(255, 115, 165, 0.88)");

      // 5. ASCII Manta Ray (RTL mid-water, Merge Green)
      const mSpan = width + 260;
      const mX = width + 100 - ((t * 34 + width * 0.55) % mSpan);
      const mY = height * 0.44 + Math.sin(t * 0.9) * 14;
      drawAscii(ASCII_MANTA[frameSlow], mX, mY, 13, "rgba(94, 240, 111, 0.88)");

      // 6. ASCII Sea Turtle (LTR lower-mid water, crisp white)
      const tSpan = width + 240;
      const tX = -160 + ((t * 30 + width * 0.15) % tSpan);
      const tY = height * 0.62 + Math.sin(t * 1.0 + 1) * 10;
      drawAscii(ASCII_TURTLE[frameSlow], tX, tY, 13, "rgba(201, 220, 255, 0.9)");

      // 7. Two pulsing ASCII Jellyfish drifting gently
      const j1X = width * 0.08 + Math.sin(t * 0.7) * 18;
      const j1Y = height * 0.55 + Math.cos(t * 1.1) * 14;
      drawAscii(ASCII_JELLY[frameSlow], j1X, j1Y, 12, "rgba(255, 115, 165, 0.82)");

      const j2X = width * 0.9 + Math.cos(t * 0.6) * 16;
      const j2Y = height * 0.32 + Math.sin(t * 1.0) * 14;
      drawAscii(ASCII_JELLY[(frameSlow + 1) % 2], j2X, j2Y, 12, "rgba(94, 240, 111, 0.78)");

      // 8. Waving ASCII Octopus perched near the right reef floor
      const octX = Math.max(20, width - 170);
      const octY = height - 185 + Math.sin(t * 1.3) * 5;
      drawAscii(ASCII_OCTOPUS[frameSlow], octX, octY, 13, "rgba(255, 115, 165, 0.92)");

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

function truncateLabel(name: string, maxLen: number): string {
  if (name.length <= maxLen) return name;
  return `${name.slice(0, maxLen - 1)}…`;
}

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
      aria-label="MergeTank living ASCII repository aquarium"
      className="relative w-full overflow-hidden"
    >
      {/* First texture-pack backdrop (cobalt underwater sunbeams + sandy floor) */}
      <div
        className="relative min-h-[620px] w-full lg:min-h-[680px]"
        style={{
          backgroundImage: "url('/tank/backdrop-full.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center 35%",
        }}
      >
        {/* Seamless top readability scrim + bottom merge into #0d2f8e deep-scroll canvas */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10, 35, 107, 0.62) 0%, rgba(13, 47, 142, 0.1) 26%, rgba(13, 47, 142, 0.08) 68%, rgba(13, 47, 142, 0.94) 93%, #0d2f8e 100%)",
          }}
          aria-hidden="true"
        />

        {/* 60fps Animated ASCII Sea Creatures, Swaying Kelp & Rising Bubbles */}
        <AsciiTankCanvas />

        {/* Top editorial overlay bar */}
        <div className="relative z-10 mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-xl">
              <h1
                className="font-display text-3xl font-bold leading-[1.06] tracking-[-0.03em] sm:text-5xl"
                style={{
                  color: "var(--ink-primary)",
                  textShadow: "0 2px 12px rgba(0, 0, 0, 0.55)",
                }}
              >
                Where active repos rise to the surface
              </h1>
              <p
                className="mt-2 text-sm font-medium leading-relaxed sm:text-base"
                style={{
                  color: "var(--ink-primary)",
                  opacity: 0.94,
                  textShadow: "0 2px 10px rgba(0, 0, 0, 0.65)",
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
                    className="btn-press btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold"
                  >
                    <GitCompareArrows className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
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
                    className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold cursor-pointer"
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

        {/* Depth-stratified interactive ASCII Repo Bubbles (Desktop & Tablet) */}
        <div className="relative z-10 mx-auto mt-1 hidden h-[400px] max-w-[1320px] px-4 sm:block sm:px-6 lg:h-[440px] lg:px-8">
          {tankRepos.map((repo, idx) => {
            const slot = BUBBLE_SLOTS[idx];
            if (!slot) return null;
            const isSelected = idx === selectedIndex;
            const isSurface = slot.zone === "Sunlit Surface";
            const isMid = slot.zone === "Mid-Current";

            const accentColor = isSurface
              ? "var(--accent-sun)"
              : isMid
                ? "var(--accent-coral)"
                : "var(--ink-secondary)";

            const label = truncateLabel(repo.name, isSurface ? 12 : 10);

            return (
              <button
                key={repo.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
                aria-label={`${repo.fullName} — Velocity score ${repo.velocityScore}, ${repo.mergedPrs30d} human PRs merged in 30 days`}
                className="tank-bubble-bob absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-2xl px-3 py-2 text-center focus-visible:outline-2"
                style={{
                  left: `${slot.xPct}%`,
                  top: `${slot.yPct}%`,
                  animationDuration: `${slot.durationSec}s`,
                  animationDelay: `${slot.delaySec}s`,
                  backgroundColor: isSelected
                    ? "rgba(8, 28, 87, 0.94)"
                    : "rgba(10, 35, 107, 0.76)",
                  backdropFilter: "blur(8px)",
                  WebkitBackdropFilter: "blur(8px)",
                  border: isSelected
                    ? "2px solid var(--ink-primary)"
                    : `1.5px solid ${accentColor}`,
                  boxShadow: "3px 3px 0 var(--shadow-card)",
                }}
              >
                <span
                  className="font-mono-num block text-[10px] leading-none"
                  style={{ color: accentColor }}
                  aria-hidden="true"
                >
                  {isSurface ? "╭─── ° ───╮" : "╭── o ──╮"}
                </span>
                <span
                  className="font-mono-num mt-1 block text-sm font-bold leading-none sm:text-base"
                  style={{ color: accentColor }}
                >
                  {repo.velocityScore}
                </span>
                <span
                  className="font-mono-num mt-1 block text-xs font-semibold leading-tight"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {label}
                </span>
                <span
                  className="font-mono-num mt-0.5 block text-[10px] leading-none"
                  style={{ color: "var(--ink-muted)" }}
                >
                  {repo.mergedPrs30d} PRs
                </span>
                <span
                  className="font-mono-num mt-1 block text-[10px] leading-none"
                  style={{ color: accentColor }}
                  aria-hidden="true"
                >
                  {isSurface ? "╰─────────╯" : "╰───────╯"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Mobile bubble chips (< sm) */}
        <div className="relative z-10 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:hidden">
          {tankRepos.slice(0, 8).map((repo, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={repo.id}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className="btn-press flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 font-mono-num text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? "var(--accent-sun)"
                    : "var(--bg-surface-glass)",
                  color: isSelected
                    ? "var(--ink-on-accent)"
                    : "var(--ink-primary)",
                  border: "1.5px solid var(--border-strong)",
                }}
              >
                <span>{repo.velocityScore}</span>
                <span>{repo.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Repo Glass Inspector Dock at bottom of tank */}
        {activeRepo && (
          <div className="relative z-20 mx-auto max-w-[1320px] px-4 pb-6 pt-4 sm:px-6 lg:px-8 lg:pb-8">
            <div className="glass-panel flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6 sm:py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="font-mono-num rounded-full px-2.5 py-0.5 text-xs font-bold"
                    style={{
                      backgroundColor:
                        activeSlot.zone === "Sunlit Surface"
                          ? "var(--accent-sun)"
                          : "var(--accent-coral)",
                      color: "var(--ink-on-accent)",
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
                    <strong style={{ color: "var(--accent-violet-ink)" }}>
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
                      className="btn-press btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold sm:text-sm"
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
                    className="btn-press btn-primary inline-flex items-center gap-2 px-4 py-2 text-xs font-bold cursor-pointer sm:text-sm"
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
