// The price of a round (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"). Pure, no clock, mock only – no payment logic reads it yet.
//   · the rent is per day (rentPerMonth × 12 / 365) and shared by everyone present that day – so empty room-days are carried by those there;
//   · but never more than the cap per person (priceCapPerPersonMonth, pro rata by days) – what's above it the host carries (hostGap);
//   · someone who comes later lowers the price of the others: the difference is a credit (creditsByPerson).
// Amounts are rent shares in the round's currency, before the service fee (lib/pricing.ts adds it and rounds for guests).
import { HOUSE_RULES } from "@/config/houses";
import type { Stay } from "@/lib/mock";
import { daysBetween, freeRoomWindows as windowsIn, holds, nextFreeFrom as nextIn, roomNightOccupancy as occupancyIn, roomsOf, type Room } from "./rules";

export type PricedRound = Pick<Stay, "id" | "hostId" | "startDate" | "endDate" | "spotsTotal" | "spotsFilled" | "rooms"> &
  Partial<Pick<Stay, "rentPerMonth" | "priceCapPerPersonMonth" | "pricePerPerson" | "budgetPerPerson" | "priceCap">>;

const MONTH_DAYS = 365 / 12;
const DAY = 86_400_000;
const dayAt = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

const roomsFor = (round: PricedRound, rooms?: readonly Room[]) => rooms ?? roomsOf(round);

/** The rent of the whole place per month – its own, else derived from the old per-person price (× rooms, per month). */
export function rentPerMonthOf(round: PricedRound, rooms?: readonly Room[]): number {
  if (round.rentPerMonth) return round.rentPerMonth;
  const nights = Math.max(1, daysBetween(round.startDate, round.endDate));
  const perPerson = round.pricePerPerson ?? (round.budgetPerPerson ? (round.budgetPerPerson.min + round.budgetPerPerson.max) / 2 : 0);
  return (perPerson / nights) * MONTH_DAYS * roomsFor(round, rooms).length;
}

/** The most a person pays per month – its own, else the old cap per person over the round, else a quarter above an even share. */
export function capPerMonthOf(round: PricedRound, rooms?: readonly Room[]): number {
  if (round.priceCapPerPersonMonth) return round.priceCapPerPersonMonth;
  const nights = Math.max(1, daysBetween(round.startDate, round.endDate));
  if (round.priceCap) return (round.priceCap / nights) * MONTH_DAYS;
  const list = roomsFor(round, rooms);
  return (rentPerMonthOf(round, list) / Math.max(1, list.length)) * 1.25;
}

/** Who's there on a day (people with a stay covering it), plus an extra stay not in the rooms yet. */
function presentOn(rooms: readonly Room[], day: string, extra?: { personId?: string; from: string; to: string }): number {
  const ids = new Set<string>();
  let anonymous = 0;
  for (const room of rooms)
    for (const s of room.stays)
      if (holds(s) && s.from <= day && s.to > day) {
        if (s.personId) ids.add(s.personId);
        else anonymous++;
      }
  if (extra && extra.from <= day && extra.to > day && !(extra.personId && ids.has(extra.personId))) anonymous++;
  return ids.size + anonymous;
}

/** What one stay pays (its share of each day's rent, capped) and the most it could pay (the cap over its days). */
export function priceForStay(round: PricedRound, stay: { personId?: string; from: string; to: string }, rooms?: readonly Room[]): { amount: number; cap: number } {
  const list = roomsFor(round, rooms);
  const rentDay = rentPerMonthOf(round, list) / MONTH_DAYS;
  const capDay = capPerMonthOf(round, list) / MONTH_DAYS;
  const days = daysBetween(stay.from, stay.to);
  let amount = 0;
  for (let i = 0; i < days; i++) {
    const day = dayAt(stay.from, i);
    if (day < round.startDate || day >= round.endDate) continue;
    amount += Math.min(rentDay / Math.max(1, presentOn(list, day, stay)), capDay);
  }
  return { amount, cap: capDay * days };
}

/** The rent nobody pays because of the cap (or because no one's there) – the host carries it. */
export function hostGap(round: PricedRound, rooms?: readonly Room[]): number {
  const list = roomsFor(round, rooms);
  const rentDay = rentPerMonthOf(round, list) / MONTH_DAYS;
  const capDay = capPerMonthOf(round, list) / MONTH_DAYS;
  let gap = 0;
  for (let i = 0; i < daysBetween(round.startDate, round.endDate); i++) {
    const n = presentOn(list, dayAt(round.startDate, i));
    gap += Math.max(0, rentDay - Math.min(rentDay / Math.max(1, n), capDay) * n);
  }
  return gap;
}

/**
 * The credits of a later arrival: each person's price as it stood when they came (only those who had arrived by then) minus the price now –
 * the newcomers carry part of the empty days. Mock: shown, never paid out.
 */
export function creditsByPerson(round: PricedRound, rooms?: readonly Room[]): Record<string, number> {
  const list = roomsFor(round, rooms);
  const out: Record<string, number> = {};
  for (const room of list)
    for (const s of room.stays) {
      if (!holds(s) || !s.personId) continue;
      const then = list.map((r) => ({ ...r, stays: r.stays.filter((x) => x.from <= s.from) }));
      const credit = priceForStay(round, s, then).amount - priceForStay(round, s, list).amount;
      if (credit >= 1) out[s.personId] = (out[s.personId] ?? 0) + Math.round(credit);
    }
  return out;
}

/** The round's fill: occupied room-nights ÷ all room-nights. */
export const roomNightOccupancy = (round: PricedRound, rooms?: readonly Room[]) => occupancyIn(round, roomsFor(round, rooms));
/** The round's free room windows. */
export const freeRoomWindows = (round: PricedRound, rooms?: readonly Room[]) => windowsIn(round, roomsFor(round, rooms));
/** The first day a room is free for at least the minimum stay. */
export const nextFreeFrom = (round: PricedRound, rooms?: readonly Room[]) => nextIn(round, roomsFor(round, rooms));

/** The stay a card prices: the first free window of at least the minimum stay (from its start), else the whole round. */
export function quoteStayOf(round: PricedRound, rooms?: readonly Room[]): { from: string; to: string } {
  const list = roomsFor(round, rooms);
  const w = windowsIn(round, list).filter((x) => daysBetween(x.from, x.to) >= HOUSE_RULES.minStayDays).toSorted((a, b) => a.from.localeCompare(b.from))[0];
  return w ? { from: w.from, to: w.to } : { from: round.startDate, to: round.endDate };
}
