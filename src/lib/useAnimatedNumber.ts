"use client";

// A number that glides to its new value (CLAUDE.md "Move-in-Konfigurator": "Your share" counts along) – 320ms ease-out, one requestAnimationFrame
// loop; with "Reduce motion" it jumps. Only the shown value moves – the real one is always `target`.
import { useEffect, useRef, useState } from "react";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

const DURATION = 320;

export function useAnimatedNumber(target: number): number {
  const reduce = usePrefersReducedMotion();
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    if (reduce) {
      from.current = target;
      const id = requestAnimationFrame(() => setShown(target));
      return () => cancelAnimationFrame(id);
    }
    const start = performance.now();
    const begin = from.current;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION);
      const value = begin + (target - begin) * (1 - (1 - p) ** 3);
      from.current = value;
      setShown(Math.round(value));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, reduce]);
  return shown;
}
