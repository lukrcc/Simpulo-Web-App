// The price of a round (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"). Pure, no clock, mock only – no payment logic reads it yet.
//   · the rent is per day (rentPerMonth × 12 / 365) and shared by everyone present that day – so empty room-days are carried by those there;
//   · but never more than the cap per person (priceCapPerPersonMonth, pro rata by days) – what's above it the host carries (hostGap);
//   · someone who comes later lowers the price of the others: the difference is a credit (creditsByPerson).
// Amounts are rent shares in the round's currency, before the service fee (lib/pricing.ts adds it and rounds for guests).
import { HOUSE_RULES, ROOM_FACTORS, type RoomTier } from "@/config/houses";
import type { Stay } from "@/lib/mock";
import { bedsOf, daysBetween, factorOf, freeRoomWindows as windowsIn, holds, nextFreeFrom as nextIn, roomNightOccupancy as occupancyIn, roomsOf, type Room } from "./rules";

export type PricedRound = Pick<Stay, "id" | "hostId" | "startDate" | "endDate" | "spotsTotal" | "spotsFilled" | "rooms"> &
  Partial<Pick<Stay, "rentPerMonth" | "priceCapPerPersonMonth" | "pricePerPerson" | "budgetPerPerson" | "priceCap" | "roomPlan">>;

export type RoomFactors = Record<RoomTier, number>;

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

/**
 * The weight of who's there on a day (CLAUDE.md "Preis pro Zimmer über Stufen"): each person present counts their room's factor (Standard 1,
 * so without tiers it's the head count), plus an extra stay not in the rooms yet (at its own factor).
 */
function weightOn(rooms: readonly Room[], day: string, factors: RoomFactors, extra?: { personId?: string; from: string; to: string; factor: number }): number {
  const ids = new Set<string>();
  let weight = 0;
  for (const room of rooms)
    for (const s of room.stays)
      if (holds(s) && s.from <= day && s.to > day) {
        if (s.personId) {
          if (ids.has(s.personId)) continue;
          ids.add(s.personId);
        }
        weight += factorOf(room, factors);
      }
  if (extra && extra.from <= day && extra.to > day && !(extra.personId && ids.has(extra.personId))) weight += extra.factor;
  return weight;
}

/**
 * What one stay pays and the most it could pay: each day's rent shared by the weight of those there (rent × factor ÷ Σ factors – the shares add
 * up to the rent), capped at factor × the cap. `roomId`: the room it's in (its factor); unset: the stay's own room, else Standard.
 */
export function priceForStay(round: PricedRound, stay: { personId?: string; from: string; to: string; roomId?: string }, rooms?: readonly Room[], factors: RoomFactors = ROOM_FACTORS): { amount: number; cap: number } {
  const list = roomsFor(round, rooms);
  const rentDay = rentPerMonthOf(round, list) / MONTH_DAYS;
  const capDay = capPerMonthOf(round, list) / MONTH_DAYS;
  const room = list.find((r) => r.id === stay.roomId) ?? list.find((r) => stay.personId && r.stays.some((s) => s.personId === stay.personId));
  const factor = factorOf(room, factors);
  const days = daysBetween(stay.from, stay.to);
  let amount = 0;
  for (let i = 0; i < days; i++) {
    const day = dayAt(stay.from, i);
    if (day < round.startDate || day >= round.endDate) continue;
    amount += Math.min((rentDay * factor) / Math.max(factor, weightOn(list, day, factors, { ...stay, factor })), capDay * factor);
  }
  return { amount, cap: capDay * factor * days };
}

/** The rent nobody pays because of the caps (or because no one's there) – the host carries it. */
export function hostGap(round: PricedRound, rooms?: readonly Room[], factors: RoomFactors = ROOM_FACTORS): number {
  const list = roomsFor(round, rooms);
  const rentDay = rentPerMonthOf(round, list) / MONTH_DAYS;
  const capDay = capPerMonthOf(round, list) / MONTH_DAYS;
  let gap = 0;
  for (let i = 0; i < daysBetween(round.startDate, round.endDate); i++) {
    const day = dayAt(round.startDate, i);
    const total = weightOn(list, day, factors);
    let paid = 0;
    for (const room of list) {
      const f = factorOf(room, factors);
      for (const s of room.stays) if (holds(s) && s.from <= day && s.to > day) paid += Math.min((rentDay * f) / Math.max(f, total), capDay * f);
    }
    gap += Math.max(0, rentDay - paid);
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

// ─── Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen") ──────────────────────────────────────────────────────────────

export interface RoomPrice {
  room: Room;
  factor: number;
  /** Rent share per person for the whole stay (House currency, before the service fee) */
  share: number;
  /** The most it can be: factor × the cap's base (null without a cap) */
  cap: number | null;
  /** Beds still free */
  free: number;
  /** An even split because the place isn't picked yet ("Room prices follow once the place is picked.") */
  estimate: boolean;
}

/** The House's whole rent for its time: its total, else the price per person × the crew, else the budget's middle × the crew. */
function rentTotalOf(stay: PricedRound & Partial<Pick<Stay, "totalPrice" | "accommodationStatus">>): number {
  if (stay.totalPrice) return stay.totalPrice;
  const perPerson = stay.pricePerPerson ?? (stay.budgetPerPerson ? (stay.budgetPerPerson.min + stay.budgetPerPerson.max) / 2 : 0);
  return perPerson * Math.max(1, stay.spotsTotal);
}

/**
 * Each room's price per person for a House with a plan: rent × factor ÷ Σ(factor of every place) – a full crew for the whole time, so the
 * shares add up to the rent. A round with its own rooms prices by the days (priceForStay). Before the place is picked: an even split.
 */
export function roomPrices(stay: PricedRound & Partial<Pick<Stay, "totalPrice" | "accommodationStatus">>, rooms?: readonly Room[], factors: RoomFactors = ROOM_FACTORS): RoomPrice[] {
  const list = roomsFor(stay, rooms);
  const free = (room: Room) => Math.max(0, bedsOf(room) - room.stays.filter(holds).length);
  if (stay.rooms?.length) {
    return list.map((room) => {
      const quote = priceForStay(stay, { from: stay.startDate, to: stay.endDate, roomId: room.id }, list, factors);
      return { room, factor: factorOf(room, factors), share: quote.amount, cap: quote.cap, free: free(room), estimate: true };
    });
  }
  const total = rentTotalOf(stay);
  const picked = stay.accommodationStatus === "locked";
  const weight = list.reduce((n, room) => n + factorOf(room, factors) * bedsOf(room), 0) || 1;
  const capBase = stay.priceCap ?? stay.budgetPerPerson?.max ?? null;
  return list.map((room) => {
    const factor = factorOf(room, factors);
    return {
      room,
      factor,
      share: picked ? (total * factor) / weight : total / Math.max(1, stay.spotsTotal),
      cap: capBase === null ? null : picked ? capBase * factor : capBase,
      free: free(room),
      estimate: !picked,
    };
  });
}

/** The room a person is in (or asked for), its price. */
export function roomPriceFor(stay: PricedRound & Partial<Pick<Stay, "totalPrice" | "accommodationStatus">>, rooms: readonly Room[], userId: string | null, factors: RoomFactors = ROOM_FACTORS): RoomPrice | undefined {
  if (!userId) return undefined;
  return roomPrices(stay, rooms, factors).find((p) => p.room.stays.some((s) => s.personId === userId));
}
