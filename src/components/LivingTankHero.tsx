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
  sizePx: number;
  img: string;
  durationSec: number;
  delaySec: number;
  zone: "Sunlit Surface" | "Mid-Current" | "Reef Floor";
}

// Stratified by merge velocity: Merge-Green orbs at the sunlit surface, Hot-Pink orbs in mid & reef zones
const BUBBLE_SLOTS: BubbleSlot[] = [
  // Sunlit Surface (top 4 — highest velocity / Merge Green)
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

/**
 * 60fps HTML5 Canvas aquarium renderer: animates the 5 sticker sea creatures,
 * rising ambient micro-bubbles, and subtle sunlit caustic shafts.
 * Respects prefers-reduced-motion by drawing a single calm frame.
 */
function AnimatedTankCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const loadImg = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };

    const sprites = {
      school: loadImg("/tank/school-fish.png"),
      gold: loadImg("/tank/gold-fish.png"),
      manta: loadImg("/tank/manta-ray.png"),
      turtle: loadImg("/tank/sea-turtle.png"),
      octopus: loadImg("/tank/octopus.png"),
    };

    // Deterministic ambient micro-bubbles rising from the reef
    const ambientBubbles = Array.from({ length: 26 }, (_, i) => ({
      xFrac: ((i * 37) % 97) / 100 + 0.015,
      yOffset: ((i * 53) % 100) / 100,
      radius: 2 + (i % 5) * 1.4,
      speed: 0.022 + (i % 4) * 0.008,
      wobbleAmp: 4 + (i % 4) * 2.5,
      wobbleFreq: 1.2 + (i % 3) * 0.5,
      isGreen: i % 5 === 0,
      isPink: i % 7 === 0,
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

    const drawSprite = (
      img: HTMLImageElement,
      x: number,
      y: number,
      targetW: number,
      flipX: boolean,
      rotRad: number,
      alpha = 0.94
    ) => {
      if (!img.complete || img.naturalWidth === 0) return;
      const targetH = (img.naturalHeight / img.naturalWidth) * targetW;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      if (rotRad) ctx.rotate(rotRad);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(img, -targetW / 2, -targetH / 2, targetW, targetH);
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const t = reducedMotion ? 12 : (now - startTime) / 1000;
      ctx.clearRect(0, 0, width, height);

      // 1. Subtle swaying caustic light shafts from sunlit top-center
      ctx.save();
      for (let i = 0; i < 4; i++) {
        const sway = Math.sin(t * 0.45 + i * 1.4) * 28;
        const baseX = width * (0.28 + i * 0.15) + sway;
        const grad = ctx.createLinearGradient(baseX, 0, baseX + 60, height * 0.8);
        grad.addColorStop(0, "rgba(180, 218, 255, 0.12)");
        grad.addColorStop(1, "rgba(180, 218, 255, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(baseX - 28, 0);
        ctx.lineTo(baseX + 36, 0);
        ctx.lineTo(baseX + 120, height * 0.82);
        ctx.lineTo(baseX - 10, height * 0.82);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 2. Rising ambient micro-bubbles
      for (const b of ambientBubbles) {
        const prog = (b.yOffset + t * b.speed) % 1;
        const y = height * (1 - prog);
        const x =
          width * b.xFrac + Math.sin(t * b.wobbleFreq + b.yOffset * 10) * b.wobbleAmp;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, b.radius, 0, Math.PI * 2);
        ctx.fillStyle = b.isGreen
          ? "rgba(48, 200, 68, 0.34)"
          : b.isPink
            ? "rgba(255, 79, 139, 0.3)"
            : "rgba(247, 249, 252, 0.24)";
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "rgba(247, 249, 252, 0.45)";
        ctx.stroke();
        ctx.restore();
      }

      const scale = Math.min(1, Math.max(0.65, width / 1280));

      // 3. School of blue fish (RTL across sunlit upper water)
      const schoolSpan = width + 360;
      const schoolX = width + 180 - ((t * 36 + 220) % schoolSpan);
      const schoolY = height * 0.22 + Math.sin(t * 0.9) * 10;
      drawSprite(sprites.school, schoolX, schoolY, 180 * scale, false, Math.sin(t * 0.9) * 0.03, 0.88);

      // 4. Golden reef fish pair (LTR mid-upper)
      const goldSpan = width + 280;
      const goldX = -140 + ((t * 42 + 480) % goldSpan);
      const goldY = height * 0.37 + Math.sin(t * 1.2 + 1.1) * 12;
      drawSprite(sprites.gold, goldX, goldY, 120 * scale, true, Math.cos(t * 1.2) * 0.04, 0.92);

      // 5. Manta ray gliding serenely (RTL mid-water)
      const mantaSpan = width + 440;
      const mantaX = width + 220 - ((t * 28 + 640) % mantaSpan);
      const mantaY = height * 0.51 + Math.sin(t * 0.75 + 2.0) * 16;
      drawSprite(sprites.manta, mantaX, mantaY, 210 * scale, false, Math.sin(t * 0.75) * 0.05, 0.92);

      // 6. Sea turtle paddling (LTR lower water)
      const turtleSpan = width + 360;
      const turtleX = -180 + ((t * 24 + 140) % turtleSpan);
      const turtleY = height * 0.67 + Math.sin(t * 0.85 + 0.5) * 10;
      drawSprite(sprites.turtle, turtleX, turtleY, 145 * scale, true, Math.sin(t * 0.85) * 0.035, 0.93);

      // 7. Coral octopus swaying gently on the right reef above the dock
      const octX = width - 92 * scale;
      const octY = height - 148 * scale + Math.sin(t * 1.1) * 6;
      drawSprite(sprites.octopus, octX, octY, 128 * scale, false, Math.sin(t * 0.8) * 0.04, 0.96);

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
      className="relative w-full overflow-hidden"
    >
      {/* Full-bleed Cobalt Risograph underwater backdrop — fades seamlessly into #0d2f8e scroll texture */}
      <div
        className="relative min-h-[600px] w-full lg:min-h-[660px]"
        style={{
          backgroundImage: "url('/tank/backdrop-full.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center 35%",
        }}
      >
        {/* Seamless top readability wash + bottom blend into exact #0d2f8e deep-scroll canvas */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(10, 35, 107, 0.65) 0%, rgba(13, 47, 142, 0.08) 26%, rgba(13, 47, 142, 0.06) 66%, rgba(13, 47, 142, 0.92) 92%, #0d2f8e 100%)",
          }}
          aria-hidden="true"
        />

        {/* Coral reef seafloor foreground (blends naturally into cobalt depth) */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 select-none"
          aria-hidden="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/tank/reef-floor.png"
            alt=""
            className="w-full max-h-[210px] object-cover object-bottom opacity-90"
            style={{
              maskImage:
                "linear-gradient(to bottom, black 55%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, black 55%, transparent 100%)",
            }}
          />
        </div>

        {/* 60fps HTML5 Canvas animated creatures, caustic shafts & rising micro-bubbles */}
        <AnimatedTankCanvas />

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

        {/* Depth-stratified floating repo bubbles (Desktop & Tablet interactive tank) */}
        <div className="relative z-10 mx-auto mt-1 hidden h-[390px] max-w-[1320px] px-4 sm:block sm:px-6 lg:h-[430px] lg:px-8">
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
                  outline: isSelected ? "2.5px solid var(--ink-primary)" : "none",
                  outlineOffset: "4px",
                }}
              >
                {/* Hand-painted Merge-Green / Hot-Pink glass bubble */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={slot.img}
                  alt=""
                  className="pointer-events-none h-full w-full object-contain"
                  style={{
                    filter: "drop-shadow(0 6px 14px rgba(7, 16, 48, 0.5))",
                  }}
                />
                {/* Crisp repo label & velocity score inside bubble */}
                <span className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-2.5 text-center">
                  <span
                    className="font-mono-num text-sm font-bold leading-none sm:text-base"
                    style={{
                      color: "var(--ink-on-accent)",
                      textShadow: "0 1px 6px rgba(255, 255, 255, 0.9)",
                    }}
                  >
                    {repo.velocityScore}
                  </span>
                  <span
                    className="mt-1 max-w-full truncate text-[11px] font-bold leading-tight"
                    style={{
                      color: "var(--ink-on-accent)",
                      textShadow: "0 1px 6px rgba(255, 255, 255, 0.92)",
                    }}
                  >
                    {repo.name}
                  </span>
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
                className="btn-press flex shrink-0 items-center gap-2 rounded-full px-3.5 py-2 text-xs font-semibold cursor-pointer"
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
                <span className="font-mono-num">{repo.velocityScore}</span>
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
