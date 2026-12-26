// ONE source per House for its phase, costs, place and dates (CLAUDE.md "Eine Quelle pro House: Phase, Kosten, Unterkunft, Termine").
// Your houses (Needs you, Next up) and the House page (Needs you, Costs, The place, Next up) read only this – so they never disagree.
// PURE: no clock inside (the caller passes today), no store hook.
//
// The phase, in order: crew → place → costs → pay → movein
//   crew   – the crew isn't full yet and there's no place
//   place  – the crew is full, the place isn't picked yet
//   costs  – the place is picked, the shares aren't set yet
//   pay    – place picked AND costs fixed (the host booked it with a price, or asked for shares): the ONLY phase with open payments
//   movein – everyone paid
import { cardPlaceSourceOf } from "@/lib/placeStatus";
import type { Payment, Stay } from "@/lib/types";

export const HOUSE_PHASES = ["crew", "place", "costs", "pay", "movein"] as const;
export type HousePhase = (typeof HOUSE_PHASES)[number];

/** The place is picked: booked/locked, a listing link, a Simpulo Place or the host's own place. */
export function placePickedOf(stay: Stay): boolean {
  return stay.accommodationStatus === "locked" || cardPlaceSourceOf(stay) !== null;
}

/** The shares are fixed: the host asked for them, or the place is locked with a price. */
export function costsSetOf(stay: Stay): boolean {
  return Boolean(stay.sharesRequestedAt) || (stay.accommodationStatus === "locked" && Boolean(stay.pricePerPerson || stay.totalPrice));
}

/** The phase from the House and its payments (refunded ones don't count). */
export function housePhaseOf(stay: Stay, payments: readonly Payment[], crewIn: number): HousePhase {
  const own = payments.filter((p) => p.stayId === stay.id && p.status !== "refunded");
  const place = placePickedOf(stay);
  const costs = place && costsSetOf(stay);
  if (costs && (stay.allPaidAt || (own.length > 0 && own.every((p) => p.status === "paid")))) return "movein";
  if (costs) return "pay";
  if (place) return "costs";
  return crewIn >= stay.spotsTotal ? "place" : "crew";
}

/** The first and last day, with the times the host set (Stay.practical) – Next up on both pages reads these. */
export interface HouseDate {
  kind: "checkIn" | "moveOut";
  date: string;
  time?: string;
}

export function houseDatesOf(stay: Stay): [HouseDate, HouseDate] {
  return [
    { kind: "checkIn", date: stay.startDate, ...(stay.practical?.checkInTime && { time: stay.practical.checkInTime }) },
    { kind: "moveOut", date: stay.endDate, ...(stay.practical?.checkOutTime && { time: stay.practical.checkOutTime }) },
  ];
}

export interface HouseState {
  phase: HousePhase;
  placePicked: boolean;
  costsSet: boolean;
  /** The person's own payment (none for the host) */
  mine?: Payment;
  /** The own share is open – only ever in phase "pay" */
  payOpen: boolean;
  /** What the person pays (share + Simpulo service), House currency; null while costs aren't set */
  amount: number | null;
  /** The deadline of the open shares */
  dueAt?: string;
  paid: number;
  count: number;
  dates: [HouseDate, HouseDate];
}

/** Everything both pages show about one House for one person. */
export function houseStateOf(stay: Stay, payments: readonly Payment[], crewIn: number, me: string | null): HouseState {
  const phase = housePhaseOf(stay, payments, crewIn);
  const own = payments.filter((p) => p.stayId === stay.id && p.status !== "refunded");
  const mine = me && me !== stay.hostId ? own.find((p) => p.userId === me) : undefined;
  const costsSet = phase === "pay" || phase === "movein";
  const payOpen = phase === "pay" && mine?.status === "pending" && !mine.claimedPaidAt;
  return {
    phase,
    placePicked: phase !== "crew" && phase !== "place",
    costsSet,
    mine,
    payOpen,
    amount: costsSet && mine ? mine.total : null,
    dueAt: phase === "pay" ? stay.paymentDueAt : undefined,
    paid: own.filter((p) => p.status === "paid").length,
    count: own.length,
    dates: houseDatesOf(stay),
  };
}
