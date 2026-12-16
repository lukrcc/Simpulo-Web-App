"use client";

import { useMemo } from "react";

/** A light confetti burst, once – nothing with "reduce motion" (globals.css .confetti). Colours from the card tokens. */
const CONFETTI_COLORS = ["var(--brand-action)", "var(--card-icon-green)", "var(--card-icon-blue)", "var(--card-icon-pink)", "var(--card-icon-orange)"];
export function Confetti() {
  const bits = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 7) * 40, drift: ((i * 53) % 60) - 30, turn: (i * 47) % 360, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] })), []);
  return (
    <span aria-hidden className="confetti pointer-events-none absolute inset-x-0 -top-6 h-0">
      {bits.map((b, i) => (
        <span key={i} className="confetti-bit" style={{ left: `${b.left}%`, animationDelay: `${b.delay}ms`, backgroundColor: b.color, ["--drift" as string]: `${b.drift}px`, ["--turn" as string]: `${b.turn}deg` }} />
      ))}
    </span>
  );
}
