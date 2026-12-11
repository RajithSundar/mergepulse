"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Compass,
  GitCompareArrows,
  Github,
  Pause,
  Play,
  X,
  ExternalLink,
} from "lucide-react";
import type { RepoListItem } from "@/lib/queries";
import type { PersonalizedRepoItem } from "@/lib/personalization";
import { formatCompactNumber, formatMergeDuration } from "@/lib/metrics";
import { trackRepoClick } from "@/lib/track-client";
import { fetchCachedJson } from "@/lib/client-cache";
import { BookmarkButton } from "./BookmarkButton";
import { Sparkline } from "./Sparkline";

interface LivingTankHeroProps {
  repos: RepoListItem[];
  personalizedRepos?: PersonalizedRepoItem[];
  learnedStackLabels?: string[];
  userLogin?: string | null;
  authenticated: boolean;
  totalRepos: number;
  totalMerged30d: number;
}

interface BubbleSlot {
  xPct: number;
  yPct: number;
  sizePx: number; // Integer multiples of 32px base sprite (64, 96, 128)
  img: string;
  durationSec: number;
  delaySec: number;
  zone: "Sunlit Surface" | "Mid-Current" | "Reef Floor";
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

const BUBBLE_SLOTS: BubbleSlot[] = [
  // Sunlit Surface (top 4 — 3x integer scale = 96px Merge Green pixel orbs)
  { xPct: 16, yPct: 24, sizePx: 96, img: "/pixel-assets/bubble-green.png", durationSec: 2.8, delaySec: 0, zone: "Sunlit Surface" },
  { xPct: 39, yPct: 19, sizePx: 96, img: "/pixel-assets/bubble-green.png", durationSec: 3.2, delaySec: 0.4, zone: "Sunlit Surface" },
  { xPct: 62, yPct: 21, sizePx: 96, img: "/pixel-assets/bubble-green.png", durationSec: 2.6, delaySec: 0.9, zone: "Sunlit Surface" },
  { xPct: 84, yPct: 25, sizePx: 96, img: "/pixel-assets/bubble-green.png", durationSec: 3.0, delaySec: 0.2, zone: "Sunlit Surface" },

  // Mid-Current (next 4 — Hot Pink pixel orbs)
  { xPct: 12, yPct: 50, sizePx: 96, img: "/pixel-assets/bubble-pink.png", durationSec: 3.4, delaySec: 1.1, zone: "Mid-Current" },
  { xPct: 33, yPct: 46, sizePx: 96, img: "/pixel-assets/bubble-pink.png", durationSec: 2.9, delaySec: 0.3, zone: "Mid-Current" },
  { xPct: 56, yPct: 48, sizePx: 96, img: "/pixel-assets/bubble-pink.png", durationSec: 3.3, delaySec: 1.4, zone: "Mid-Current" },
  { xPct: 79, yPct: 51, sizePx: 96, img: "/pixel-assets/bubble-pink.png", durationSec: 3.1, delaySec: 0.7, zone: "Mid-Current" },

  // Reef Floor (next 4 — 2x integer scale = 64px Ice-Blue pixel orbs)
  { xPct: 22, yPct: 74, sizePx: 64, img: "/pixel-assets/bubble-ice.png", durationSec: 3.6, delaySec: 0.5, zone: "Reef Floor" },
  { xPct: 45, yPct: 72, sizePx: 64, img: "/pixel-assets/bubble-ice.png", durationSec: 3.2, delaySec: 1.2, zone: "Reef Floor" },
  { xPct: 68, yPct: 75, sizePx: 64, img: "/pixel-assets/bubble-ice.png", durationSec: 3.5, delaySec: 0.1, zone: "Reef Floor" },
  { xPct: 88, yPct: 73, sizePx: 64, img: "/pixel-assets/bubble-ice.png", durationSec: 3.0, delaySec: 0.8, zone: "Reef Floor" },
];

const SPARK_COLORS = ["#6bf072", "#ff4f8b", "#f7d469", "#8ed4ff", "#f0f7ff"];

/**
 * 16-bit Pixel Aquarium Canvas:
 * Uses imageSmoothingEnabled = false, integer pixel-grid snapping (2px grid),
 * dense always-visible pixel marine sprites, rising square pixel bubbles,
 * and click-triggered pixel spark bursts.
 */
function PixelAquariumCanvas({
  sparkQueueRef,
  paused,
}: {
  sparkQueueRef: React.MutableRefObject<Array<{ xPct: number; yPct: number }>>;
  paused: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const loadImg = (src: string) => {
      const img = new Image();
      img.src = src;
      return img;
    };

    const loadCycle = (prefix: string) => [
      loadImg(`/pixel-assets/${prefix}-f1.png`),
      loadImg(`/pixel-assets/${prefix}-f2.png`),
      loadImg(`/pixel-assets/${prefix}-f3.png`),
      loadImg(`/pixel-assets/${prefix}-f4.png`),
    ];

    const sprites = {
      school: loadCycle("sprite-school"),
      gold: loadCycle("sprite-goldfish"),
      manta: loadCycle("sprite-manta"),
      turtle: loadCycle("sprite-turtle"),
      octopus: loadCycle("sprite-octopus"),
      jellyfish: loadCycle("sprite-jellyfish"),
      tang: loadCycle("sprite-tang"),
    };

    type Species = keyof typeof sprites;

    interface MarineCreature {
      species: Species;
      /** Native nose direction in source PNG: +1 = faces right, -1 = faces left */
      nativeFacing: 1 | -1;
      /** Depth layer: 0 = distant background, 1 = mid-water, 2 = foreground */
      depth: 0 | 1 | 2;
      x: number;
      y: number;
      vx: number;
      vy: number;
      /** Current horizontal travel sign (+1 right, -1 left) */
      dir: 1 | -1;
      baseSpeed: number;
      homeYFrac: number;
      phase: number;
      cycleSpeed: number;
      scaleOffset: number;
      /** Optional reef-foraging patrol bounds (x fraction 0..1) */
      patrolMinX?: number;
      patrolMaxX?: number;
      pauseTimer?: number;
    }

    // 44 crisp square pixel bubbles rising across the full width
    const pixelBubbles = Array.from({ length: 44 }, (_, i) => ({
      xFrac: ((i * 29 + 5) % 98) / 100 + 0.01,
      yOffset: ((i * 47 + 11) % 100) / 100,
      speed: 0.042 + (i % 5) * 0.013,
      size: i % 5 === 0 ? 6 : i % 2 === 0 ? 4 : 2,
      color:
        i % 4 === 0
          ? "#6bf072"
          : i % 3 === 0
            ? "#ff9fc0"
            : "#8ed4ff",
    }));

    const sparks: Spark[] = [];
    let width = 0;
    let height = 0;
    let rafId = 0;
    let elapsedSec = 4;
    let lastNow = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = false;
    };

    resize();
    window.addEventListener("resize", resize);

    // 17 living marine creatures across 3 depth layers with authentic biological motion
    const creatures: MarineCreature[] = [
      // Depth 0 (distant background silhouettes, smaller & calmer)
      {
        species: "school",
        nativeFacing: -1,
        depth: 0,
        x: width * 0.78,
        y: height * 0.16,
        vx: -38,
        vy: 0,
        dir: -1,
        baseSpeed: 38,
        homeYFrac: 0.16,
        phase: 0.4,
        cycleSpeed: 3.4,
        scaleOffset: -1,
      },
      {
        species: "manta",
        nativeFacing: -1,
        depth: 0,
        x: width * 0.22,
        y: height * 0.28,
        vx: 28,
        vy: 0,
        dir: 1,
        baseSpeed: 28,
        homeYFrac: 0.28,
        phase: 1.7,
        cycleSpeed: 0.36,
        scaleOffset: -1,
      },
      {
        species: "jellyfish",
        nativeFacing: 1,
        depth: 0,
        x: width * 0.14,
        y: height * 0.42,
        vx: 5,
        vy: 0,
        dir: 1,
        baseSpeed: 6,
        homeYFrac: 0.42,
        phase: 0.9,
        cycleSpeed: 0.45,
        scaleOffset: -1,
      },
      {
        species: "school",
        nativeFacing: -1,
        depth: 0,
        x: width * 0.32,
        y: height * 0.22,
        vx: 42,
        vy: 0,
        dir: 1,
        baseSpeed: 42,
        homeYFrac: 0.22,
        phase: 2.3,
        cycleSpeed: 3.6,
        scaleOffset: -1,
      },

      // Depth 1 (mid-water swimmers)
      {
        species: "school",
        nativeFacing: -1,
        depth: 1,
        x: width * 0.56,
        y: height * 0.29,
        vx: -48,
        vy: 0,
        dir: -1,
        baseSpeed: 48,
        homeYFrac: 0.29,
        phase: 1.1,
        cycleSpeed: 4.0,
        scaleOffset: -1,
      },
      {
        species: "gold",
        nativeFacing: -1,
        depth: 1,
        x: width * 0.35,
        y: height * 0.38,
        vx: 46,
        vy: 0,
        dir: 1,
        baseSpeed: 46,
        homeYFrac: 0.38,
        phase: 0.2,
        cycleSpeed: 4.4,
        scaleOffset: -1,
      },
      {
        species: "gold",
        nativeFacing: -1,
        depth: 1,
        x: width * 0.72,
        y: height * 0.53,
        vx: -44,
        vy: 0,
        dir: -1,
        baseSpeed: 44,
        homeYFrac: 0.53,
        phase: 3.1,
        cycleSpeed: 4.2,
        scaleOffset: -1,
      },
      {
        species: "gold",
        nativeFacing: -1,
        depth: 1,
        x: width * 0.16,
        y: height * 0.58,
        vx: 40,
        vy: 0,
        dir: 1,
        baseSpeed: 40,
        homeYFrac: 0.58,
        phase: 4.6,
        cycleSpeed: 4.1,
        scaleOffset: -1,
      },
      {
        species: "turtle",
        nativeFacing: 1,
        depth: 1,
        x: width * 0.82,
        y: height * 0.34,
        vx: -30,
        vy: 0,
        dir: -1,
        baseSpeed: 30,
        homeYFrac: 0.34,
        phase: 2.1,
        cycleSpeed: 0.38,
        scaleOffset: -1,
      },
      {
        species: "jellyfish",
        nativeFacing: 1,
        depth: 1,
        x: width * 0.88,
        y: height * 0.45,
        vx: -5,
        vy: 0,
        dir: -1,
        baseSpeed: 6,
        homeYFrac: 0.45,
        phase: 2.8,
        cycleSpeed: 0.42,
        scaleOffset: 0,
      },

      // Depth 2 (hero foreground marine life + reef-foraging tangs & octopus)
      {
        species: "manta",
        nativeFacing: -1,
        depth: 2,
        x: width * 0.62,
        y: height * 0.46,
        vx: -40,
        vy: 0,
        dir: -1,
        baseSpeed: 40,
        homeYFrac: 0.46,
        phase: 0.0,
        cycleSpeed: 0.38,
        scaleOffset: 0,
      },
      {
        species: "turtle",
        nativeFacing: 1,
        depth: 2,
        x: width * 0.24,
        y: height * 0.66,
        vx: 34,
        vy: 0,
        dir: 1,
        baseSpeed: 34,
        homeYFrac: 0.66,
        phase: 0.5,
        cycleSpeed: 0.4,
        scaleOffset: 0,
      },
      {
        species: "tang",
        nativeFacing: 1,
        depth: 2,
        x: width * 0.18,
        y: height * 0.74,
        vx: 38,
        vy: 0,
        dir: 1,
        baseSpeed: 38,
        homeYFrac: 0.74,
        phase: 0.7,
        cycleSpeed: 5.5,
        scaleOffset: -1,
        patrolMinX: 0.06,
        patrolMaxX: 0.38,
        pauseTimer: 0,
      },
      {
        species: "tang",
        nativeFacing: 1,
        depth: 2,
        x: width * 0.48,
        y: height * 0.72,
        vx: -36,
        vy: 0,
        dir: -1,
        baseSpeed: 36,
        homeYFrac: 0.72,
        phase: 2.0,
        cycleSpeed: 5.2,
        scaleOffset: -1,
        patrolMinX: 0.32,
        patrolMaxX: 0.68,
        pauseTimer: 0.4,
      },
      {
        species: "tang",
        nativeFacing: 1,
        depth: 2,
        x: width * 0.76,
        y: height * 0.75,
        vx: 40,
        vy: 0,
        dir: 1,
        baseSpeed: 40,
        homeYFrac: 0.75,
        phase: 3.4,
        cycleSpeed: 5.6,
        scaleOffset: -1,
        patrolMinX: 0.58,
        patrolMaxX: 0.92,
        pauseTimer: 0,
      },
      {
        species: "tang",
        nativeFacing: 1,
        depth: 2,
        x: width * 0.63,
        y: height * 0.64,
        vx: -34,
        vy: 0,
        dir: -1,
        baseSpeed: 34,
        homeYFrac: 0.64,
        phase: 1.5,
        cycleSpeed: 5.0,
        scaleOffset: -1,
        patrolMinX: 0.42,
        patrolMaxX: 0.84,
        pauseTimer: 0,
      },
      {
        species: "octopus",
        nativeFacing: -1,
        depth: 2,
        x: width * 0.86,
        y: height * 0.72,
        vx: -18,
        vy: 0,
        dir: -1,
        baseSpeed: 18,
        homeYFrac: 0.72,
        phase: 0.3,
        cycleSpeed: 0.55,
        scaleOffset: -1,
        patrolMinX: 0.72,
        patrolMaxX: 0.94,
        pauseTimer: 0,
      },
    ];

    const snap = (v: number) => Math.round(v / 2) * 2;

    const drawCreature = (
      frames: HTMLImageElement[],
      frameIdx: number,
      x: number,
      y: number,
      scale: number,
      nativeFacing: 1 | -1,
      vx: number,
      vy: number,
      maxTiltRad: number,
      alpha: number,
      isSymmetricVertical = false
    ) => {
      const img = frames[frameIdx % frames.length];
      if (!img || !img.complete || img.naturalWidth === 0) return;
      const w = img.naturalWidth * scale;
      const h = img.naturalHeight * scale;
      const sx = snap(x);
      const sy = snap(y);
      // Mathematically guarantees every animal ALWAYS faces its direction of travel
      const flipX = isSymmetricVertical
        ? false
        : vx >= 0
          ? nativeFacing === -1
          : nativeFacing === 1;
      const rawTilt = isSymmetricVertical
        ? Math.max(-maxTiltRad, Math.min(maxTiltRad, vx * 0.01))
        : Math.max(
            -maxTiltRad,
            Math.min(
              maxTiltRad,
              Math.atan2(vy, Math.max(18, Math.abs(vx))) *
                (nativeFacing === 1 ? 1 : -1)
            )
          );

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.imageSmoothingEnabled = false;
      ctx.translate(sx, sy);
      if (flipX) ctx.scale(-1, 1);
      if (Math.abs(rawTilt) > 0.015) ctx.rotate(rawTilt);
      ctx.drawImage(img, -Math.floor(w / 2), -Math.floor(h / 2), w, h);
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const running = !pausedRef.current;
      if (running) {
        elapsedSec += dt;
      }

      const t = elapsedSec;

      // Consume any queued click spark bursts
      while (sparkQueueRef.current.length > 0) {
        const req = sparkQueueRef.current.shift()!;
        const cx = (req.xPct / 100) * width;
        const cy = (req.yPct / 100) * height;
        for (let i = 0; i < 12; i++) {
          const angle = (Math.PI * 2 * i) / 12 + (i % 2) * 0.2;
          const speed = 2.0 + (i % 3) * 1.2;
          sparks.push({
            x: cx,
            y: cy,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            life: 0,
            maxLife: 22 + (i % 6),
            color: SPARK_COLORS[i % SPARK_COLORS.length],
            size: i % 2 === 0 ? 6 : 4,
          });
        }
      }

      ctx.clearRect(0, 0, width, height);
      ctx.imageSmoothingEnabled = false;

      // 1. Rising 16-bit square pixel bubbles
      for (const b of pixelBubbles) {
        const prog = (b.yOffset + t * b.speed) % 1;
        const py = snap(height * (1 - prog));
        const px = snap(width * b.xFrac + Math.sin(t * 2.2 + b.yOffset * 12) * 7);
        ctx.fillStyle = "#070c1c";
        ctx.fillRect(px - 1, py - 1, b.size + 2, b.size + 2);
        ctx.fillStyle = b.color;
        ctx.fillRect(px, py, b.size, b.size);
        if (b.size >= 4) {
          ctx.fillStyle = "#f0f7ff";
          ctx.fillRect(px, py, 2, 2);
        }
      }

      const baseScale = width < 640 ? 2 : 3;
      const pad = 130;

      // 2. Species-authentic real-time locomotion (depth-ordered: back -> mid -> front)
      for (const c of creatures) {
        const cyc = (t * c.cycleSpeed + c.phase) % 1;
        let frameIdx = Math.floor(cyc * 4) % 4;
        let maxTilt = 0.16;
        let isJelly = false;

        if (running) {
          if (c.species === "manta") {
            // Soaring wing-beat: surge & slight lift on power downstroke (cyc 0.25..0.55), long glide after
            const strokePower = Math.max(0, Math.sin((cyc - 0.15) * Math.PI * 2));
            const speed = c.baseSpeed * (0.78 + strokePower * 0.55);
            c.vx = c.dir * speed;
            const targetY =
              height * c.homeYFrac +
              Math.sin(t * 0.55 + c.phase * 3) * 24 -
              strokePower * 9;
            c.vy = (targetY - c.y) * 2.2;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            // Hold wings level slightly longer during glide
            frameIdx = cyc < 0.2 ? 0 : cyc < 0.42 ? 1 : cyc < 0.65 ? 2 : 3;
            maxTilt = 0.17;
          } else if (c.species === "turtle") {
            // Sea turtle stroke-and-glide: strong 35% flipper stroke, 65% effortless coasting glide
            const isStroke = cyc < 0.36;
            const strokeCurve = isStroke
              ? Math.sin((cyc / 0.36) * Math.PI)
              : 0;
            const glideDecay = isStroke
              ? 1
              : Math.max(0.45, 1 - ((cyc - 0.36) / 0.64) * 0.55);
            const speed = c.baseSpeed * (0.55 + strokeCurve * 0.95) * glideDecay;
            c.vx = c.dir * speed;
            const targetY =
              height * c.homeYFrac +
              Math.sin(t * 0.45 + c.phase * 2) * 16 -
              strokeCurve * 8;
            c.vy = (targetY - c.y) * 1.8;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            frameIdx = cyc < 0.16 ? 0 : cyc < 0.36 ? 1 : cyc < 0.82 ? 2 : 3;
            maxTilt = 0.13;
          } else if (c.species === "gold") {
            // Golden reef fish: smooth undulation + periodic playful dart bursts
            const burstCycle = (t * 0.22 + c.phase) % 1;
            const isDarting = burstCycle < 0.14;
            const burstMult = isDarting
              ? 1 + Math.sin((burstCycle / 0.14) * Math.PI) * 0.85
              : 1;
            c.vx = c.dir * c.baseSpeed * burstMult;
            const targetY =
              height * c.homeYFrac +
              Math.sin(t * 1.15 + c.phase * 4) * 18 +
              Math.cos(t * 2.1 + c.phase) * 5;
            c.vy = (targetY - c.y) * 3.0;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            frameIdx = Math.floor(t * (isDarting ? 10 : 5) + c.phase * 4) % 4;
            maxTilt = 0.2;
          } else if (c.species === "school") {
            // Silver schooling fish: smooth ocean-current wave flow
            const currentWave = 0.88 + Math.sin(t * 0.9 + c.phase * 2) * 0.18;
            c.vx = c.dir * c.baseSpeed * currentWave;
            const targetY =
              height * c.homeYFrac + Math.sin(t * 0.85 + c.phase * 3) * 15;
            c.vy = (targetY - c.y) * 2.4;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            frameIdx = Math.floor(t * c.cycleSpeed + c.phase * 4) % 4;
            maxTilt = 0.12;
          } else if (c.species === "tang") {
            // Coral reef tang: forage, pause & nibble near coral, then turn & dart to next spot
            const minX = width * (c.patrolMinX ?? 0.08);
            const maxX = width * (c.patrolMaxX ?? 0.92);
            if ((c.pauseTimer ?? 0) > 0) {
              c.pauseTimer = Math.max(0, (c.pauseTimer ?? 0) - dt);
              // Gentle hover in place while nibbling
              c.vx = c.dir * 2;
              c.vy = Math.sin(t * 3.2 + c.phase) * 8;
              c.y += c.vy * dt * 0.35;
              frameIdx = Math.floor(t * 3 + c.phase * 4) % 4;
            } else {
              const burst = 0.85 + Math.sin(t * 2.4 + c.phase) * 0.35;
              c.vx = c.dir * c.baseSpeed * burst;
              const targetY =
                height * c.homeYFrac + Math.sin(t * 1.6 + c.phase * 3) * 14;
              c.vy = (targetY - c.y) * 3.2;
              c.x += c.vx * dt;
              c.y += c.vy * dt;
              frameIdx = Math.floor(t * 7 + c.phase * 4) % 4;
              if (c.x >= maxX && c.dir === 1) {
                c.dir = -1;
                c.pauseTimer = 0.8 + ((c.phase * 10) % 0.9);
              } else if (c.x <= minX && c.dir === -1) {
                c.dir = 1;
                c.pauseTimer = 0.8 + ((c.phase * 7) % 0.9);
              }
            }
            maxTilt = 0.22;
          } else if (c.species === "jellyfish") {
            // Jellyfish: sharp bell contraction pulse upward, then slow dreamy sink/drift
            isJelly = true;
            const pulse = cyc < 0.28 ? Math.sin((cyc / 0.28) * Math.PI) : 0;
            c.vx = Math.sin(t * 0.35 + c.phase * 2) * c.baseSpeed;
            // Thrust upward during contraction, gently sink back during relaxation
            c.vy = -pulse * 32 + (1 - pulse) * 9;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            // Softly keep inside vertical band
            const bandTop = height * 0.18;
            const bandBot = height * 0.62;
            if (c.y < bandTop) c.y = bandTop;
            if (c.y > bandBot) c.y = bandBot;
            frameIdx = cyc < 0.14 ? 0 : cyc < 0.34 ? 1 : cyc < 0.68 ? 2 : 3;
            maxTilt = 0.1;
          } else if (c.species === "octopus") {
            // Reef octopus: rhythmic mantle jet-pulse patrolling above the right coral shelf
            const minX = width * (c.patrolMinX ?? 0.72);
            const maxX = width * (c.patrolMaxX ?? 0.94);
            const jetPulse = cyc < 0.35 ? Math.sin((cyc / 0.35) * Math.PI) : 0;
            c.vx = c.dir * (c.baseSpeed * (0.35 + jetPulse * 1.15));
            const targetY =
              height * c.homeYFrac +
              Math.sin(t * 0.9 + c.phase) * 10 -
              jetPulse * 8;
            c.vy = (targetY - c.y) * 2.2;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            if (c.x >= maxX && c.dir === 1) c.dir = -1;
            if (c.x <= minX && c.dir === -1) c.dir = 1;
            frameIdx = cyc < 0.2 ? 0 : cyc < 0.45 ? 1 : cyc < 0.72 ? 2 : 3;
            maxTilt = 0.11;
          }

          // Smooth wrap-around for open-water swimmers (non-patrolling species)
          if (c.patrolMinX === undefined && c.species !== "jellyfish") {
            if (c.dir === 1 && c.x > width + pad) {
              c.x = -pad;
            } else if (c.dir === -1 && c.x < -pad) {
              c.x = width + pad;
            }
          }
        } else {
          isJelly = c.species === "jellyfish";
        }

        const scale = Math.max(1.5, baseScale + c.scaleOffset);
        const depthAlpha = c.depth === 0 ? 0.68 : c.depth === 1 ? 0.9 : 1;
        drawCreature(
          sprites[c.species],
          frameIdx,
          c.x,
          c.y,
          scale,
          c.nativeFacing,
          c.vx,
          c.vy,
          maxTilt,
          depthAlpha,
          isJelly
        );
      }

      // 3. Click-triggered pixel spark bursts
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx;
        sp.y += sp.vy;
        sp.life += 1;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const sz = sp.life > sp.maxLife * 0.6 ? 2 : sp.size;
        ctx.fillStyle = "#070c1c";
        ctx.fillRect(snap(sp.x) - 1, snap(sp.y) - 1, sz + 2, sz + 2);
        ctx.fillStyle = sp.color;
        ctx.fillRect(snap(sp.x), snap(sp.y), sz, sz);
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [sparkQueueRef]);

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
  personalizedRepos = [],
  learnedStackLabels = [],
  userLogin = null,
  authenticated,
  totalRepos,
  totalMerged30d,
}: LivingTankHeroProps) {
  const hasPersonalized = authenticated && personalizedRepos.length > 0;
  const [tankMode, setTankMode] = useState<"for-you" | "global">(
    hasPersonalized ? "for-you" : "global"
  );
  const activeList: PersonalizedRepoItem[] =
    tankMode === "for-you" && hasPersonalized ? personalizedRepos : repos;
  const tankRepos = activeList.slice(0, BUBBLE_SLOTS.length);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [overviewIndex, setOverviewIndex] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<string>>(new Set());
  const bubbleRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const hoveredIndexRef = useRef<number | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    fetchCachedJson<{ ids?: string[] }>("/api/bookmarks?mode=ids", 15_000)
      .then((data) => {
        if (!active || !data?.ids) return;
        setBookmarkedIds(new Set(data.ids));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [authenticated]);

  // Escape key closes the Repo Overview modal
  useEffect(() => {
    if (overviewIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOverviewIndex(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [overviewIndex]);

  // 60fps buoyant sine-wave drift + breathing resize for repo bubbles (stabilizes on hover per Fitts's Law)
  useEffect(() => {
    let rafId = 0;
    let elapsed = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!pausedRef.current) {
        elapsed += dt;
      }

      for (let i = 0; i < BUBBLE_SLOTS.length; i++) {
        const el = bubbleRefs.current[i];
        if (!el) continue;
        const isHovered = hoveredIndexRef.current === i;
        const phase = i * 1.47 + 0.5;
        const dx = isHovered ? 0 : Math.sin(elapsed * 0.68 + phase) * 14;
        const dy = isHovered ? -4 : Math.sin(elapsed * 1.08 + phase * 1.65) * 11;
        const scale = isHovered
          ? 1.09
          : 1 + Math.sin(elapsed * 0.92 + phase * 2.2) * 0.065;
        el.style.transform = `translate3d(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px), 0) scale(${scale.toFixed(3)})`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const sparkQueueRef = useRef<Array<{ xPct: number; yPct: number }>>([]);

  const activeRepo = tankRepos[selectedIndex] ?? null;
  const activeSlot = BUBBLE_SLOTS[selectedIndex] ?? BUBBLE_SLOTS[0];
  const overviewRepo =
    overviewIndex !== null ? (tankRepos[overviewIndex] ?? null) : null;
  const overviewSlot =
    overviewIndex !== null
      ? (BUBBLE_SLOTS[overviewIndex] ?? BUBBLE_SLOTS[0])
      : BUBBLE_SLOTS[0];

  function handleMouseMove(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    // Snap parallax to integer pixels for crisp 16-bit feel
    setParallax({
      x: Math.round(nx * 6),
      y: Math.round(ny * 4),
    });
  }

  function handleBubbleClick(idx: number, slot: BubbleSlot) {
    setSelectedIndex(idx);
    setOverviewIndex(idx);
    sparkQueueRef.current.push({ xPct: slot.xPct, yPct: slot.yPct });
  }

  return (
    <section
      aria-label="MergeTank 16-bit pixel repository aquarium"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setParallax({ x: 0, y: 0 })}
      className="relative w-full overflow-hidden"
    >
      <div className="relative min-h-[640px] w-full lg:min-h-[700px]">
        {/* Parallax Layer 1 (Far): 16-bit Bayer-dithered sunlit cobalt ocean */}
        <div
          className="pointer-events-none absolute -inset-3"
          style={{
            backgroundImage: "url('/pixel-assets/bg-hero-far.png')",
            backgroundSize: "cover",
            backgroundPosition: "center 30%",
            imageRendering: "pixelated",
            transform: `translate3d(${-parallax.x}px, ${-parallax.y}px, 0)`,
            transition: "transform 160ms steps(3, end)",
          }}
          aria-hidden="true"
        />

        {/* Parallax Layer 2 (Mid): 16-bit Pixel Aquarium Canvas (creatures + bubbles + click sparks) */}
        <PixelAquariumCanvas sparkQueueRef={sparkQueueRef} paused={paused} />

        {/* Parallax Layer 3 (Foreground): Hand-drawn 16-bit pixel coral reef perched cleanly above dock */}
        <div
          className="pointer-events-none absolute -inset-x-4 bottom-[86px] select-none sm:bottom-[92px]"
          style={{
            transform: `translate3d(${parallax.x}px, 0, 0)`,
            transition: "transform 160ms steps(3, end)",
          }}
          aria-hidden="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/pixel-assets/fg-coral-reef.png"
            alt=""
            className="w-full max-h-[260px] object-cover object-bottom"
          />
        </div>

        {/* Seamless bottom fill from reef base into exact #102a78 deep pixel tile */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[96px]"
          style={{
            backgroundColor: "var(--bg-canvas)",
          }}
          aria-hidden="true"
        />

        {/* Top Header Overlay inside high-contrast 9-slice pixel container */}
        <div className="relative z-10 mx-auto max-w-[1320px] px-4 pt-6 sm:px-6 lg:px-8 lg:pt-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="surface-card max-w-xl p-4 sm:p-5">
              <h1
                className="font-pixel-head text-base leading-relaxed sm:text-xl"
                style={{ color: "var(--ink-primary)" }}
              >
                {tankMode === "for-you" && hasPersonalized
                  ? "YOUR PERSONAL TANK"
                  : "WHERE ACTIVE REPOS RISE"}
              </h1>
              <p
                className="mt-2 text-sm leading-relaxed sm:text-base"
                style={{ color: "var(--ink-secondary)" }}
              >
                {tankMode === "for-you" && hasPersonalized
                  ? `Fast-merging repos learned from @${userLogin}'s GitHub stack, bookmarks, and PRs. Click any orb for a quick overview.`
                  : "Open-source GitHub repos stratified by live human PR velocity. Click any pixel orb to inspect — fast-merging repos rise to the sunlit surface."}
              </p>
              {tankMode === "for-you" && learnedStackLabels.length > 0 && (
                <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className="text-[11px] font-medium"
                    style={{ color: "var(--ink-muted)" }}
                  >
                    Learned taste:
                  </span>
                  {learnedStackLabels.map((lbl) => (
                    <span
                      key={lbl}
                      className="px-2 py-0.5 font-mono-num text-[11px] font-semibold"
                      style={{
                        backgroundColor: "var(--bg-inset)",
                        color: "var(--accent-sun-hi)",
                        border: "1px solid var(--border-strong)",
                      }}
                    >
                      {lbl}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {hasPersonalized && (
                <div
                  className="inline-flex p-0.5"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    border: "2px solid var(--ink-outline)",
                    boxShadow: "3px 3px 0 var(--ink-outline)",
                  }}
                  role="group"
                  aria-label="Tank ranking mode"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setTankMode("for-you");
                      setSelectedIndex(0);
                    }}
                    className="px-3 py-1.5 text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor:
                        tankMode === "for-you"
                          ? "var(--accent-sun)"
                          : "transparent",
                      color:
                        tankMode === "for-you"
                          ? "var(--ink-on-accent)"
                          : "var(--ink-secondary)",
                    }}
                  >
                    For you
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTankMode("global");
                      setSelectedIndex(0);
                    }}
                    className="px-3 py-1.5 text-xs font-bold cursor-pointer"
                    style={{
                      backgroundColor:
                        tankMode === "global"
                          ? "var(--accent-coral)"
                          : "transparent",
                      color:
                        tankMode === "global"
                          ? "var(--ink-on-accent)"
                          : "var(--ink-secondary)",
                    }}
                  >
                    Global top
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Resume tank animation" : "Pause tank animation"}
                className="btn-press btn-secondary hit-area-expand inline-flex items-center gap-1.5 px-3 py-2.5 text-xs font-semibold cursor-pointer"
              >
                <span className="icon-morph-stack h-3.5 w-3.5" aria-hidden="true">
                  <Play
                    className={`h-3.5 w-3.5 ${paused ? "icon-morph-in" : "icon-morph-out"}`}
                    strokeWidth={2}
                  />
                  <Pause
                    className={`h-3.5 w-3.5 ${paused ? "icon-morph-out" : "icon-morph-in"}`}
                    strokeWidth={2}
                  />
                </span>
                <span>{paused ? "Play" : "Pause"}</span>
              </button>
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
                    className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold"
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
                    className="btn-press btn-secondary inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold"
                  >
                    <Compass className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    How it works
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Depth-stratified 16-bit Pixel Repo Bubbles (Desktop & Tablet) */}
        <div
          data-tour="tank-hero"
          className="relative z-10 mx-auto mt-1 hidden h-[380px] max-w-[1320px] px-4 sm:block sm:px-6 lg:h-[420px] lg:px-8"
        >
          {tankRepos.map((repo, idx) => {
            const slot = BUBBLE_SLOTS[idx];
            if (!slot) return null;
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={repo.id}
                ref={(el) => {
                  bubbleRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => handleBubbleClick(idx, slot)}
                onMouseEnter={() => {
                  hoveredIndexRef.current = idx;
                  setSelectedIndex(idx);
                }}
                onMouseLeave={() => {
                  if (hoveredIndexRef.current === idx) {
                    hoveredIndexRef.current = null;
                  }
                }}
                aria-label={`${repo.fullName} — Velocity score ${repo.velocityScore}, ${repo.mergedPrs30d} human PRs merged in 30 days. Click for overview`}
                className="absolute cursor-pointer focus-visible:outline-2"
                style={{
                  left: `${slot.xPct}%`,
                  top: `${slot.yPct}%`,
                  transform: "translate3d(-50%, -50%, 0)",
                  willChange: "transform",
                  zIndex: isSelected ? 20 : 10,
                }}
              >
                <div
                  className={`relative flex flex-col items-center ${isSelected ? "orb-squash-pop" : ""}`}
                  style={{
                    opacity: isSelected ? 1 : 0.84,
                    transitionProperty: "opacity",
                    transitionDuration: "var(--duration-fast)",
                    transitionTimingFunction: "var(--ease-out)",
                  }}
                >
                  {/* Integer-scaled 16-bit pixel bubble sprite */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slot.img}
                    alt=""
                    width={slot.sizePx}
                    height={slot.sizePx}
                    style={{
                      width: `${slot.sizePx}px`,
                      height: `${slot.sizePx}px`,
                      outline: isSelected
                        ? "3px solid var(--accent-gold)"
                        : "none",
                      outlineOffset: "2px",
                    }}
                  />
                  {/* High-contrast 16-bit score badge centered on orb */}
                  <span
                    className="font-pixel-head pointer-events-none absolute top-1/2 -translate-y-1/2 px-1.5 py-0.5 text-[10px]"
                    style={{
                      backgroundColor: "rgba(7, 12, 28, 0.88)",
                      color:
                        slot.zone === "Sunlit Surface"
                          ? "var(--accent-sun-hi)"
                          : slot.zone === "Mid-Current"
                            ? "var(--accent-violet-ink)"
                            : "var(--ink-primary)",
                      border: "2px solid var(--ink-outline)",
                    }}
                  >
                    {repo.velocityScore}
                  </span>
                  {/* Crisp dark pixel name tag below orb (guaranteed >12:1 contrast) */}
                  <span
                    className="font-display pointer-events-none -mt-2 max-w-[110px] truncate px-2 py-0.5 text-xs font-bold"
                    style={{
                      backgroundColor: isSelected
                        ? "var(--accent-coral)"
                        : "var(--bg-surface)",
                      color: isSelected
                        ? "var(--ink-on-accent)"
                        : "var(--ink-primary)",
                      border: "2px solid var(--ink-outline)",
                      boxShadow: "2px 2px 0 var(--ink-outline)",
                    }}
                  >
                    {repo.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mobile pixel repo selector chips (< sm) */}
        <div className="relative z-10 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:hidden">
          {tankRepos.slice(0, 8).map((repo, idx) => {
            const isSelected = idx === selectedIndex;
            const slot = BUBBLE_SLOTS[idx];
            return (
              <button
                key={repo.id}
                type="button"
                onClick={() => handleBubbleClick(idx, slot)}
                className="btn-press flex shrink-0 items-center gap-2 px-3 py-2 text-xs font-bold cursor-pointer"
                style={{
                  backgroundColor: isSelected
                    ? "var(--accent-coral)"
                    : "var(--bg-surface)",
                  color: isSelected
                    ? "var(--ink-on-accent)"
                    : "var(--ink-primary)",
                  border: "2px solid var(--ink-outline)",
                  boxShadow: "3px 3px 0 var(--ink-outline)",
                }}
              >
                <span className="font-mono-num">{repo.velocityScore}</span>
                <span>{repo.name}</span>
              </button>
            );
          })}
        </div>

        {/* Selected Repo 9-Slice Pixel Inspector Dock */}
        {activeRepo && (
          <div
            data-tour="tank-dock"
            className="relative z-20 mx-auto max-w-[1320px] px-4 pb-6 pt-3 sm:px-6 lg:px-8 lg:pb-8"
          >
            <div className="glass-panel flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6 sm:py-4">
              <div key={activeRepo.id} className="mask-wipe-in min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span
                    className="follow-through font-pixel-head px-2 py-1 text-[9px]"
                    style={{
                      backgroundColor:
                        activeSlot.zone === "Sunlit Surface"
                          ? "var(--accent-sun)"
                          : activeSlot.zone === "Mid-Current"
                            ? "var(--accent-coral)"
                            : "var(--accent-cyan)",
                      color: "var(--ink-on-accent)",
                      border: "2px solid var(--ink-outline)",
                    }}
                  >
                    {activeSlot.zone}
                  </span>
                  <span
                    className="font-display truncate text-base font-bold sm:text-lg"
                    style={{ color: "var(--ink-primary)" }}
                  >
                    {activeRepo.fullName}
                  </span>
                  {activeRepo.primaryLanguage && (
                    <span
                      className="px-2 py-0.5 text-xs font-semibold"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--ink-primary)",
                        border: "2px solid var(--ink-outline)",
                      }}
                    >
                      {activeRepo.primaryLanguage}
                    </span>
                  )}
                  {tankMode === "for-you" && activeRepo.matchReason && (
                    <span
                      className="px-2 py-0.5 font-mono-num text-[11px] font-semibold"
                      style={{
                        backgroundColor: "var(--accent-sun-soft)",
                        color: "var(--accent-sun-hi)",
                        border: "1px solid var(--accent-sun)",
                      }}
                    >
                      {activeRepo.matchReason}
                    </span>
                  )}
                </div>

                {activeRepo.description && (
                  <p
                    className="mt-1.5 line-clamp-1 text-xs sm:text-sm"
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
                    <strong style={{ color: "var(--accent-sun-hi)" }}>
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
                    <BookmarkButton
                      repoId={activeRepo.id}
                      initialSaved={bookmarkedIds.has(activeRepo.id)}
                      onToggle={(saved) =>
                        setBookmarkedIds((prev) => {
                          const next = new Set(prev);
                          if (saved) next.add(activeRepo.id);
                          else next.delete(activeRepo.id);
                          return next;
                        })
                      }
                    />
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
                      className="btn-press btn-secondary inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold sm:text-sm"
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

      {/* Staged Repo Overview Modal on Bubble Click (Stage Focus + Miller's Law + Fitts's Law + Von Restorff CTA) */}
      {overviewRepo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="repo-overview-title"
        >
          <button
            type="button"
            aria-label="Close repository overview"
            onClick={() => setOverviewIndex(null)}
            className="modal-backdrop fixed inset-0 cursor-default"
          />
          <div className="modal-panel surface-card relative z-10 w-full max-w-lg p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="follow-through font-pixel-head px-2 py-1 text-[9px]"
                    style={{
                      backgroundColor:
                        overviewSlot.zone === "Sunlit Surface"
                          ? "var(--accent-sun)"
                          : overviewSlot.zone === "Mid-Current"
                            ? "var(--accent-coral)"
                            : "var(--accent-cyan)",
                      color: "var(--ink-on-accent)",
                      border: "2px solid var(--ink-outline)",
                    }}
                  >
                    {overviewSlot.zone}
                  </span>
                  <span
                    className="font-mono-num px-2 py-0.5 text-xs font-bold"
                    style={{
                      backgroundColor: "var(--bg-inset)",
                      color: "var(--accent-sun-hi)",
                      border: "2px solid var(--ink-outline)",
                    }}
                  >
                    Score {overviewRepo.velocityScore}
                  </span>
                  {overviewRepo.primaryLanguage && (
                    <span
                      className="px-2 py-0.5 text-xs font-medium"
                      style={{
                        backgroundColor: "var(--bg-subtle)",
                        color: "var(--ink-primary)",
                        border: "2px solid var(--ink-outline)",
                      }}
                    >
                      {overviewRepo.primaryLanguage}
                    </span>
                  )}
                  {tankMode === "for-you" && overviewRepo.matchReason && (
                    <span
                      className="px-2 py-0.5 font-mono-num text-[11px] font-semibold"
                      style={{
                        backgroundColor: "var(--accent-sun-soft)",
                        color: "var(--accent-sun-hi)",
                        border: "1px solid var(--accent-sun)",
                      }}
                    >
                      {overviewRepo.matchReason}
                    </span>
                  )}
                </div>

                <h2
                  id="repo-overview-title"
                  className="font-display mt-3 text-xl font-bold leading-tight sm:text-2xl"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {overviewRepo.fullName}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => setOverviewIndex(null)}
                aria-label="Close overview"
                className="btn-press hit-area-expand shrink-0 p-1.5 cursor-pointer"
                style={{ color: "var(--ink-secondary)" }}
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            {overviewRepo.description && (
              <p
                className="mask-wipe-in mt-3 text-sm leading-relaxed"
                style={{ color: "var(--ink-secondary)" }}
              >
                {overviewRepo.description}
              </p>
            )}

            {/* Miller's Law: 3 chunked tabular velocity metrics */}
            <div className="follow-through mt-5 grid grid-cols-3 gap-3">
              <div
                className="p-3"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  border: "2px solid var(--ink-outline)",
                }}
              >
                <p
                  className="text-[11px]"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Human PRs (30d)
                </p>
                <p
                  className="font-mono-num mt-1 text-lg font-bold"
                  style={{ color: "var(--ink-primary)" }}
                >
                  {overviewRepo.mergedPrs30d}
                </p>
                <p
                  className="font-mono-num text-[11px]"
                  style={{ color: "var(--accent-violet-ink)" }}
                >
                  {overviewRepo.externalMergedPrs30d} external
                </p>
              </div>

              <div
                className="p-3"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  border: "2px solid var(--ink-outline)",
                }}
              >
                <p
                  className="text-[11px]"
                  style={{ color: "var(--ink-muted)" }}
                >
                  External rate
                </p>
                <p
                  className="font-mono-num mt-1 text-lg font-bold"
                  style={{ color: "var(--accent-sun-hi)" }}
                >
                  {Math.round(overviewRepo.externalMergeRate * 100)}%
                </p>
                <p
                  className="font-mono-num text-[11px]"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {formatCompactNumber(overviewRepo.stars)} stars
                </p>
              </div>

              <div
                className="p-3"
                style={{
                  backgroundColor: "var(--bg-inset)",
                  border: "2px solid var(--ink-outline)",
                }}
              >
                <p
                  className="text-[11px]"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Median merge
                </p>
                <p
                  className="font-mono-num mt-1 text-lg font-bold"
                  style={{ color: "var(--accent-gold)" }}
                >
                  {formatMergeDuration(overviewRepo.medianMergeHours)}
                </p>
                <p
                  className="font-mono-num text-[11px]"
                  style={{ color: "var(--ink-secondary)" }}
                >
                  {overviewRepo.goodFirstIssueCount} starter issues
                </p>
              </div>
            </div>

            {/* 14-day merge cadence sparkline */}
            <div
              className="mt-4 flex items-center justify-between gap-4 px-3.5 py-2.5"
              style={{
                backgroundColor: "var(--bg-inset)",
                border: "2px solid var(--ink-outline)",
              }}
            >
              <div>
                <p
                  className="text-xs font-medium"
                  style={{ color: "var(--ink-primary)" }}
                >
                  14-day merge cadence
                </p>
                <p
                  className="text-[11px]"
                  style={{ color: "var(--ink-muted)" }}
                >
                  Daily human PR merges across the last two weeks
                </p>
              </div>
              <Sparkline values={overviewRepo.sparkline} />
            </div>

            {/* Topics */}
            {overviewRepo.topics.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {overviewRepo.topics.slice(0, 5).map((topic) => (
                  <span
                    key={topic}
                    className="px-2 py-0.5 font-mono-num text-[11px]"
                    style={{
                      backgroundColor: "var(--bg-canvas)",
                      color: "var(--ink-secondary)",
                      border: "1px solid var(--border-hairline)",
                    }}
                  >
                    {topic}
                  </span>
                ))}
              </div>
            )}

            {/* Von Restorff Effect: one primary CTA ("Inspect full velocity") + secondary Save & GitHub */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                {authenticated && (
                  <BookmarkButton
                    repoId={overviewRepo.id}
                    initialSaved={bookmarkedIds.has(overviewRepo.id)}
                    onToggle={(saved) =>
                      setBookmarkedIds((prev) => {
                        const next = new Set(prev);
                        if (saved) next.add(overviewRepo.id);
                        else next.delete(overviewRepo.id);
                        return next;
                      })
                    }
                  />
                )}
                <a
                  href={overviewRepo.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackRepoClick(overviewRepo.fullName)}
                  className="btn-press btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold"
                >
                  GitHub
                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                </a>
              </div>

              {authenticated ? (
                <Link
                  href={`/repo/${overviewRepo.owner}/${overviewRepo.name}`}
                  onClick={() => setOverviewIndex(null)}
                  className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold"
                >
                  Inspect full velocity
                  <ArrowUpRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setOverviewIndex(null);
                    window.dispatchEvent(new CustomEvent("mergetank:open-auth"));
                  }}
                  className="btn-press btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm font-bold cursor-pointer"
                >
                  <Github className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  Sign in to inspect repo
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
