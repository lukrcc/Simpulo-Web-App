// A House's price per person for guests – ONE function for cards, the Spotlight, the House page and the request (CLAUDE.md "Preis auf Karten –
// eine Zahl"). Always what a guest pays: the rent share plus Simpulo's service fee (lib/fees.ts guestFee – the same as the payment step), never
// "≈"; a range only while no place is picked (the budget per person, "est.").
//   · fixed (the place is locked): the share + fee, exact in the House's currency;
//   · variable (no place picked yet): the host's budget range per person + fee, rounded to whole tens of the viewer's currency, marked as an
//     estimate ("€500–700 pp est.");
//   · the cap (variable only): `priceCap` + fee – "You never pay more than €X"; without one in the data, no cap.
import { guestFee, stayMonths, stayNights } from "./fees";
import { convertApprox } from "./rates";
import { priceForStay, quoteStayOf, roomPrices, type PricedRound, type RoomFactors } from "./houses/pricing";
import type { Room } from "./houses/rules";
import type { Currency, Stay } from "./types";
import { HOST_PAYS_FEE_ON_OWN_ROOM } from "@/config/policies";

export type PricedStay = Pick<Stay, "accommodationStatus" | "pricePerPerson" | "budgetPerPerson" | "currency"> &
  Partial<Pick<Stay, "priceCap" | "rooms" | "id" | "hostId" | "startDate" | "endDate" | "spotsTotal" | "spotsFilled" | "rentPerMonth" | "priceCapPerPersonMonth" | "roomPlan" | "totalPrice">>;

export interface GuestPrice {
  /** Per person including the service fee, in the currency asked for */
  amount: number;
  /** A variable price: the estimate at the planned crew ("est.") */
  estimated: boolean;
  /** The most anyone pays (variable prices with a cap only), same currency */
  cap: number | null;
  currency: string;
  /** Rooms by tier (CLAUDE.md "Move-in-Konfigurator"): the cheapest free room without extras – shown "from €x pp" */
  from?: boolean;
  /**
   * No place picked yet (CLAUDE.md "Suggested Houses haben keine eigene Seite"): the top of the budget range per person (with the fee) – shown
   * "€X–Y pp est."; `amount` is then the bottom. Undefined when the range is one number.
   */
  max?: number;
}

/** Share + the Simpulo service, in the House's currency (unrounded share in, whole units out). */
const withFee = (share: number, currency: string, months = 1, nights?: number) => Math.round(share + guestFee(share, currency, months, nights));

export interface MemberPrice {
  /** The person's share of the rent (House currency) */
  rentShare: number;
  /** The Simpulo service on it – 0 for the host (config/policies.ts HOST_PAYS_FEE_ON_OWN_ROOM) */
  service: number;
  /** What the person pays: rentShare + service */
  total: number;
}

/**
 * THE price of one person in a House (CLAUDE.md "Preisanzeige – Endpreise überall"): { rentShare, service, total } in the House's currency.
 * Every display reads it (cards, House page, Costs, checkout); the breakdown (rent share · Simpulo service) only shows when paying and in
 * Costs. `member` null = a guest who isn't in yet; the host pays no service. `share` overrides the rent share (a room's own price).
 */
export function priceForMember(house: PricedStay, member: string | { id: string } | null, share?: number): MemberPrice {
  const id = typeof member === "string" ? member : (member?.id ?? null);
  const rentShare = Math.round(share ?? (house.accommodationStatus === "locked" && house.pricePerPerson ? house.pricePerPerson : (house.budgetPerPerson?.min ?? house.pricePerPerson ?? 0)));
  const isHost = id !== null && id === house.hostId;
  const service = isHost && !HOST_PAYS_FEE_ON_OWN_ROOM ? 0 : guestFee(rentShare, house.currency, stayMonths(house), stayNights(house));
  return { rentShare, service, total: rentShare + service };
}

/** An estimate rounded to whole tens (in large currencies – IDR, KRW – to three significant digits). */
function roundEstimate(amount: number): number {
  if (amount < 10_000) return Math.round(amount / 10) * 10;
  const step = 10 ** (Math.floor(Math.log10(amount)) - 2);
  return Math.round(amount / step) * step;
}

/**
 * The guest's price per person – in the House's currency, or converted to `to` (the viewer's). null while there's nothing to show yet
 * ("Price set with crew").
 */
export function guestPrice(stay: PricedStay, to?: Currency | string | null, viewerId?: string | null): GuestPrice | null {
  const code = to ?? stay.currency;
  // The host sees their own share without the Simpulo service (they don't pay it).
  const asHost = !!viewerId && viewerId === stay.hostId && !HOST_PAYS_FEE_ON_OWN_ROOM;
  const fee = (share: number): number => (asHost ? Math.round(share) : withFee(share, stay.currency, stayMonths(stay), stayNights(stay)));
  const convert = (amount: number) => (code === stay.currency ? amount : convertApprox(amount, stay.currency, code as Currency));
  // A round with its own rooms (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"): the price of the first free window – the day rent shared by
  // those there, capped (lib/houses/pricing.ts) – always an estimate, and "never more than" the cap over those days.
  if (stay.rooms?.length && stay.startDate && stay.endDate && stay.id && stay.hostId) {
    const round = stay as PricedRound;
    const quote = priceForStay(round, quoteStayOf(round));
    return { amount: roundEstimate(convert(fee(quote.amount))), estimated: true, cap: roundEstimate(convert(fee(quote.cap))), currency: code };
  }
  // Rooms by tier, place booked (CLAUDE.md "Move-in-Konfigurator"): "from" the cheapest free room, without extras – when the rooms differ.
  if (stay.accommodationStatus === "locked" && stay.roomPlan?.length && stay.id && stay.hostId && stay.startDate && stay.endDate) {
    const prices = roomPrices(stay as PricedRound & Pick<Stay, "accommodationStatus">);
    const free = prices.filter((p) => p.free > 0);
    const pool = free.length ? free : prices;
    const min = Math.min(...pool.map((p) => p.share));
    if (pool.length && min < Math.max(...prices.map((p) => p.share))) return { amount: Math.round(convert(fee(min))), estimated: false, cap: null, currency: code, from: true };
  }
  if (stay.accommodationStatus === "locked" && stay.pricePerPerson)
    return { amount: Math.round(convert(priceForMember(stay, asHost ? (viewerId ?? null) : null).total)), estimated: false, cap: null, currency: code };
  if (stay.budgetPerPerson) {
    // No place picked yet: the budget as a range (both ends with the fee), an estimate.
    const cap = stay.priceCap ? Math.round(convert(fee(stay.priceCap))) : null;
    const low = roundEstimate(convert(fee(stay.budgetPerPerson.min)));
    const high = roundEstimate(convert(withFee(Math.max(stay.budgetPerPerson.min, stay.budgetPerPerson.max), stay.currency, stayMonths(stay), stayNights(stay))));
    return { amount: low, estimated: true, cap, currency: code, ...(high > low && { max: high }) };
  }
  return null;
}

/**
 * A round's price for one stay (arrive–leave), as a guest sees it: the estimate and "never more than", both with the service fee, rounded to
 * tens, in the viewer's currency – the request's line (CLAUDE.md "Ort → Runde → Zimmer → Aufenthalt"). Mock: the payment is unchanged.
 */
export function stayPeriodPrice(stay: Stay, period: { from: string; to: string }, to?: Currency | string | null): { amount: number; cap: number; currency: string } {
  const code = to ?? stay.currency;
  const convert = (amount: number) => (code === stay.currency ? amount : convertApprox(amount, stay.currency, code as Currency));
  const quote = priceForStay(stay, period);
  return { amount: roundEstimate(convert(withFee(quote.amount, stay.currency, stayMonths(stay), stayNights(stay)))), cap: roundEstimate(convert(withFee(quote.cap, stay.currency, stayMonths(stay), stayNights(stay)))), currency: code };
}

/**
 * Every room's price per person as a guest sees it (CLAUDE.md "Preis pro Zimmer über Stufen"): the room's rent share + the service fee, in
 * the viewer's currency – exact when the place is booked, else an estimate rounded to tens (an even split until the place is picked).
 */
export function guestRoomPrices(stay: Stay, rooms: readonly Room[], factors: RoomFactors, to?: Currency | string | null) {
  const code = to ?? stay.currency;
  const convert = (amount: number) => (code === stay.currency ? amount : convertApprox(amount, stay.currency, code as Currency));
  return roomPrices(stay, rooms, factors).map((p) => {
    const amount = convert(withFee(p.share, stay.currency, stayMonths(stay), stayNights(stay)));
    const cap = p.cap === null ? null : convert(withFee(p.cap, stay.currency, stayMonths(stay), stayNights(stay)));
    return { ...p, amount: p.estimate ? roundEstimate(amount) : Math.round(amount), cap: cap === null ? null : p.estimate ? roundEstimate(cap) : Math.round(cap), currency: code };
  });
}
