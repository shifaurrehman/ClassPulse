"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Animated number for KPI tiles. Eases from 0 to `target` over ~400ms;
 * returns `target` instantly when the user prefers reduced motion.
 */
export function useCountUp(target: number, durationMs = 400): number {
  const [value, setValue] = useState(0);
  const frame = useRef<number | null>(null);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Reduced motion resolves on the first frame (duration 0) instead of a
    // synchronous setState in the effect.
    const duration = reduced ? 0 : durationMs;
    const start = performance.now();
    const tick = (now: number) => {
      const t = duration === 0 ? 1 : Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3); // ease-out cubic
      setValue(Math.round(target * eased));
      if (t < 1) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [target, durationMs]);

  return value;
}
