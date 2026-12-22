// "Wahl-Reihenfolge verlosen" (CLAUDE.md "Preisaufteilung + Wahl-Reihenfolge"): who picks a room first on site, drawn fairly. Pure – the
// caller passes the clock and the random source. TODO(backend): the draw runs server-side in a Cloud Function, so no client can retry it.
import { LOTTERY_OPENS_DAYS_BEFORE, LOTTERY_TIMEOUT_H } from "@/config/policies";
import type { Stay } from "./types";

const DAY = 86_400_000;

/** A uniform random number in [0, 1) from the browser's cryptographic source (never Math.random for a draw). */
export function secureRandom(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 2 ** 32;
}

/** Fisher–Yates: every order equally likely. Returns a new array. */
export function fisherYates<T>(items: readonly T[], random: () => number = secureRandom): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Only Houses whose rooms are picked on site: no Simpulo Place, no own place, no room plan – and at least two people. */
export function lotteryApplies(stay: Pick<Stay, "simpuloPlaceId" | "placeId" | "roomPlan" | "rooms">, crewSize: number): boolean {
  return !stay.simpuloPlaceId && !stay.placeId && !stay.roomPlan?.length && !stay.rooms?.length && crewSize >= 2;
}

export type LotteryPhase = "closed" | "waiting" | "drawn";

const startOf = (stay: Pick<Stay, "startDate">) => Date.parse(`${stay.startDate}T00:00:00`);

/**
 * Where "Who picks first?" stands: open once the crew agreed on room prices, at the latest LOTTERY_OPENS_DAYS_BEFORE days before move-in;
 * "drawn" when it's settled (an order, or everyone sorts it out themselves); closed after move-in day without a result.
 */
export function lotteryPhase(stay: Pick<Stay, "startDate" | "lottery" | "roomDeal">, now: number): LotteryPhase {
  if (stay.lottery?.mode) return "drawn";
  const start = startOf(stay);
  if (now >= start + DAY) return "closed";
  if (stay.roomDeal || now >= start - LOTTERY_OPENS_DAYS_BEFORE * DAY) return "waiting";
  return "closed";
}

/** It's due: everyone answered, or the first answer was LOTTERY_TIMEOUT_H ago. */
export function lotteryDue(stay: Pick<Stay, "lottery">, crew: readonly string[], now: number): boolean {
  const l = stay.lottery;
  if (!l || l.mode || !l.firstAt) return false;
  if (crew.every((id) => l.choices[id])) return true;
  return now - Date.parse(l.firstAt) >= LOTTERY_TIMEOUT_H * 3_600_000;
}

/** "We'll sort it out ourselves" only when EVERYONE chose it – one "Draw" is enough for a draw (and the timeout draws). */
export function lotteryMode(stay: Pick<Stay, "lottery">, crew: readonly string[]): "draw" | "self" {
  const c = stay.lottery?.choices ?? {};
  return crew.length > 0 && crew.every((id) => c[id] === "self") ? "self" : "draw";
}

/** Room picking on arrival (from move-in day): who's next in the drawn order (null = anyone, everyone picked, or not yet). */
export function nextPicker(stay: Pick<Stay, "lottery" | "roomPicks">, crew: readonly string[]): string | null {
  if (stay.lottery?.mode !== "draw" || !stay.lottery.order) return null;
  return stay.lottery.order.find((id) => crew.includes(id) && stay.roomPicks?.[id] === undefined) ?? null;
}

/** Room picking is open: from move-in day, once the order is settled (or everyone sorts it out). */
export function pickingOpen(stay: Pick<Stay, "startDate" | "endDate" | "lottery">, now: number): boolean {
  return Boolean(stay.lottery?.mode) && now >= startOf(stay) && now < Date.parse(`${stay.endDate}T23:59:59`);
}
