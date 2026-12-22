// Room prices agreed by the crew (CLAUDE.md "Preise, Zimmer & Los"): pure – no store, no clock. Every room gets −, = or +; the prices are
// balanced so that their sum is EXACTLY the House's total (whole currency units, the rest by largest remainder) and no room moves more than
// ROOM_ADJUST_MAX from the base price (total ÷ rooms). TODO(backend): the same function in a Cloud Function, the charge via Stripe.
import { ROOM_ADJUST_MAX, ROOM_ADJUST_PCT } from "@/config/policies";

/** One room's chip: cheaper, equal, better. */
export type RoomAdjust = -1 | 0 | 1;

/** Split `total` (whole units) into integers proportional to `weights`; the sum is exactly `total`. */
function splitByWeights(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).toSorted((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; rest > 0; k = (k + 1) % order.length, rest--) out[order[k].i] += 1;
  return out;
}

/**
 * The price of every room, in whole units of the House's currency; Σ = total. `adjust[i]` is the chip of room i. Rooms that would land
 * beyond ±ROOM_ADJUST_MAX of the base are held at the limit and the rest is balanced over the others.
 */
export function roomPricesFor(total: number, adjust: readonly RoomAdjust[]): number[] {
  const n = adjust.length;
  if (n === 0) return [];
  const t = Math.round(total);
  const base = t / n;
  const lo = base * (1 - ROOM_ADJUST_MAX);
  const hi = base * (1 + ROOM_ADJUST_MAX);
  const weights = adjust.map((a) => 1 + a * ROOM_ADJUST_PCT);
  // Fix the rooms that cross a limit, then share what's left by weight among the free ones (a few rounds settle it).
  const fixed: (number | null)[] = Array(n).fill(null);
  for (let round = 0; round < n; round++) {
    const free = weights.map((w, i) => (fixed[i] === null ? i : -1)).filter((i) => i >= 0);
    const left = t - fixed.reduce<number>((a, b) => a + (b ?? 0), 0);
    const wSum = free.reduce((a, i) => a + weights[i], 0);
    let changed = false;
    for (const i of free) {
      const p = (left * weights[i]) / wSum;
      if (p > hi) { fixed[i] = hi; changed = true; } else if (p < lo) { fixed[i] = lo; changed = true; }
    }
    if (!changed) break;
  }
  const free = fixed.map((f, i) => (f === null ? i : -1)).filter((i) => i >= 0);
  const left = t - fixed.reduce<number>((a, b) => a + (b ?? 0), 0);
  const shares = fixed.map((f, i) => (f !== null ? f : (left * weights[i]) / free.reduce((a, j) => a + weights[j], 0)));
  // Whole units, Σ exactly the total.
  return splitByWeights(t, shares);
}

/** The base price per person: total ÷ spots, rounded down – the rest on the host (lib/pricing.ts externalShares). */
export const basePrice = (total: number, spots: number): number => (spots > 0 ? Math.floor(Math.round(total) / spots) : 0);

/** Quick picks: all equal · one better, one smaller. */
export function quickPick(kind: "equal" | "oneBetter", rooms: number): RoomAdjust[] {
  const out: RoomAdjust[] = Array(rooms).fill(0);
  if (kind === "oneBetter" && rooms >= 2) {
    out[0] = 1;
    out[rooms - 1] = -1;
  }
  return out;
}
