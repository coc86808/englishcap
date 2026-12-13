"use client";

import React, { useEffect, useRef, useState } from "react";
import { easeOutCubic, formatStatDisplay, parseStatDisplay } from "@/lib/homeMotion";
import styles from "./HomeMotion.module.css";

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
  distance?: "sm" | "md";
  as?: "div" | "section";
}

export function ScrollReveal({
  children,
  className = "",
  delayMs = 0,
  distance = "md",
  as = "div",
}: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<"idle" | "hidden" | "visible">("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      typeof IntersectionObserver === "undefined"
    ) {
      setState("visible");
      return;
    }

    const rect = el.getBoundingClientRect();
    if (rect.top <= window.innerHeight * 0.95) {
      setState("visible");
      return;
    }

    setState("hidden");

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
            setState("visible");
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.04, rootMargin: "0px 0px -24px 0px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const Tag = as;
  const styleVars = delayMs
    ? ({ "--reveal-delay": `${delayMs}ms` } as React.CSSProperties)
    : undefined;

  return (
    <Tag
      ref={ref}
      className={`${styles.reveal} ${className}`.trim()}
      data-reveal={state}
      data-distance={distance}
      style={styleVars}
    >
      {children}
    </Tag>
  );
}

interface AnimatedStatNumberProps {
  text: string;
  delayMs?: number;
  durationMs?: number;
}

export function AnimatedStatNumber({
  text,
  delayMs = 340,
  durationMs = 900,
}: AnimatedStatNumberProps) {
  const [display, setDisplay] = useState(text);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const isInitial = !hasMountedRef.current;
    hasMountedRef.current = true;

    const parsed = parseStatDisplay(text);
    if (
      !parsed ||
      parsed.target <= 0 ||
      typeof window === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      setDisplay(text);
      return;
    }

    const effectiveDelay = isInitial ? delayMs : 0;
    const effectiveDuration = isInitial ? durationMs : 550;

    let rafId = 0;
    const startTimer = window.setTimeout(() => {
      const startTime = performance.now();

      function tick(now: number) {
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / effectiveDuration);
        if (progress >= 1) {
          setDisplay(text);
          return;
        }
        const eased = easeOutCubic(progress);
        const currentVal = Math.round(parsed!.target * eased);
        setDisplay(formatStatDisplay(currentVal, parsed!));
        rafId = window.requestAnimationFrame(tick);
      }

      rafId = window.requestAnimationFrame(tick);
    }, effectiveDelay);

    return () => {
      window.clearTimeout(startTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [text, delayMs, durationMs]);

  return <span className={styles.statNumber}>{display}</span>;
}
