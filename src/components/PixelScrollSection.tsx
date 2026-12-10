"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * GSAP ScrollTrigger wrapper for crisp frame-snapped pixel card reveals
 * below the fold. Respects prefers-reduced-motion automatically.
 */
export function PixelScrollSection({
  children,
  className = "",
  ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = gsap.context(() => {
      const cards = el.querySelectorAll(".surface-card, .pixel-panel-pink");
      if (cards.length > 0) {
        gsap.from(cards, {
          y: 16,
          opacity: 0,
          duration: 0.35,
          stagger: 0.08,
          ease: "steps(4)",
          clearProps: "transform,opacity",
          scrollTrigger: {
            trigger: el,
            start: "top 85%",
            once: true,
          },
        });
      }
    }, el);

    return () => ctx.revert();
  }, []);

  return (
    <section ref={ref} aria-label={ariaLabel} className={className}>
      {children}
    </section>
  );
}
