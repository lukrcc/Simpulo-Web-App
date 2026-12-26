// Checkout with a deposit – the pure part (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the quote, the deposit, the final price at the start
// check, the host's transfer per guest and the refund rules. No clock, no store – the server routes, the checkout page, the start check and
// the admin's test button all compute with these.
import { CHECKOUT_POLICY } from "@/config/checkout";
import { HOST_FEES } from "@/config/policies";
import { paymentSplit, stayMonths } from "./fees";
import { houseTypeOf, offerOf } from "./houseModel";
import { priceForStay, quoteStayOf } from "./houses/pricing";
import type { CheckoutRecord, Payment, Stay } from "./types";

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** Where every "Pay" leads: the House page with the move-in sheet open (CLAUDE.md "Move-in-Blatt"; the rest: &rest=1). */
// The public House page is the ONE page of a House (CLAUDE.md "Manage-Seite entfernt"): the move-in sheet opens over it.
export const checkoutHref = (stay: Pick<Stay, "id" | "slug">, rest = false) => `/house/${stay.slug}?movein=${stay.id}${rest ? "&rest=1" : ""}`;

export interface CheckoutQuote {
  currency: string;
  /** The whole rent and the people it's split by (for the "rent ÷ people" line) */
  rentTotal: number;
  people: number;
  share: number;
  hostFee: number;
  fee: number;
  /** share + host fee + service fee */
  total: number;
  /** "Never more than" – the cap plus its fee; null when the price is fixed */
  max: number | null;
  estimated: boolean;
  hosted: boolean;
  offer: string | null;
  deposit: number;
  rest: number;
  /** The start check: the rest is charged that day (YYYY-MM-DD) */
  restOn: string;
  /** Price per room by tier: the payer's room (for "How it adds up") */
  room?: RoomShare;
}

/** The start check's day: restDaysBefore days before the start. */
export const startCheckDate = (stay: Pick<Stay, "startDate">) => new Date(new Date(`${stay.startDate}T00:00:00Z`).getTime() - CHECKOUT_POLICY.restDaysBefore * DAY).toISOString().slice(0, 10);

/** The share in the House's currency: a fixed price, a round's first window, or the middle of the budget (an estimate). */
function shareOf(stay: Stay, room?: RoomShare): { share: number; cap: number | null; estimated: boolean } {
  // Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen"): the payer's room, when the place is picked.
  if (room && !room.estimate) return { share: Math.round(room.share), cap: room.cap === null ? null : Math.round(room.cap), estimated: Boolean(stay.rooms?.length) };
  if (stay.rooms?.length) {
    const quote = priceForStay(stay, quoteStayOf(stay));
    return { share: Math.round(quote.amount), cap: Math.round(quote.cap), estimated: true };
  }
  if (stay.accommodationStatus === "locked" && stay.pricePerPerson) return { share: stay.pricePerPerson, cap: null, estimated: false };
  if (stay.budgetPerPerson) return { share: Math.round((stay.budgetPerPerson.min + stay.budgetPerPerson.max) / 2), cap: stay.priceCap ?? stay.budgetPerPerson.max, estimated: true };
  return { share: stay.pricePerPerson ?? 0, cap: null, estimated: false };
}

/**
 * The checkout's numbers in the House's currency (what's charged): an existing payment record wins (it holds what was agreed), else the
 * House's price. The deposit is depositPercent of the total; on or after the start check everything is due today.
 */
/** The payer's room (lib/houses/pricing.ts roomPriceFor): its label, tier, factor and share. */
export interface RoomShare {
  label: string;
  tier: string;
  factor: number;
  share: number;
  cap: number | null;
  estimate: boolean;
}

export function checkoutQuote(stay: Stay, payment: Pick<Payment, "share" | "hostFee" | "fee" | "total"> | null | undefined, today: string, room?: RoomShare): CheckoutQuote {
  const base = shareOf(stay, room);
  const hosted = houseTypeOf(stay) === "hosted";
  const split = payment ? { share: payment.share, hostFee: payment.hostFee ?? 0, fee: payment.fee, total: payment.total } : paymentSplit(base.share, hosted ? (stay.hostFeePerPerson ?? 0) : 0, stay.currency, stayMonths(stay));
  const max = base.cap ? base.cap + split.hostFee + paymentSplit(base.cap, 0, stay.currency, stayMonths(stay)).fee : null;
  const restOn = startCheckDate(stay);
  const deposit = today >= restOn ? split.total : Math.round((split.total * CHECKOUT_POLICY.depositPercent) / 100);
  const people = Math.max(1, stay.spotsTotal);
  return {
    currency: stay.currency,
    rentTotal: stay.totalPrice ?? split.share * people,
    people,
    share: split.share,
    hostFee: split.hostFee,
    fee: split.fee,
    total: split.total,
    max: max && max > split.total ? max : null,
    estimated: base.estimated,
    hosted,
    offer: offerOf(stay)?.text ?? null,
    deposit,
    rest: split.total - deposit,
    restOn,
    ...(room && { room }),
  };
}

/**
 * The final price at the start check (never above "never more than"): a fixed price stays; an estimate is the planned rent shared by those
 * really in (the host counts), capped.
 */
export function finalTotal(stay: Stay, record: CheckoutRecord, crewIn: number): number {
  if (!record.estimated) return record.total;
  const planned = record.total - record.fee - record.hostFee;
  const share = Math.round((planned * Math.max(1, stay.spotsTotal)) / Math.max(2, crewIn));
  const total = share + record.hostFee + paymentSplit(share, 0, stay.currency, stayMonths(stay)).fee;
  return Math.min(record.max ?? total, Math.max(total, record.deposit));
}

/** What the host receives per guest: what the guest paid minus the service fee (and Simpulo's cut of a host fee), 24 h after move-in. */
export function transferFor(stay: Pick<Stay, "startDate">, record: CheckoutRecord): { amount: number; at: string } {
  const paid = record.deposit + (record.restStatus === "paid" ? (record.rest ?? 0) : 0);
  const amount = Math.max(0, paid - record.fee - Math.round(record.hostFee * HOST_FEES.onHostExperience));
  return { amount, at: new Date(new Date(`${stay.startDate}T00:00:00Z`).getTime() + CHECKOUT_POLICY.payoutAfterHours * HOUR).toISOString() };
}

export type RefundCase = "withdraw" | "takenOver" | "hostCancels";
export type RefundRule = "within48h" | "depositKept" | "afterStartCheck" | "takenOver" | "hostCancels";

/**
 * The cancellation rules as one function (the checkout shows them, the admin tests them): within 48 h of the deposit everything back; after
 * that the deposit stays; after the start check only when someone takes the spot over (back is what was paid minus the service fee); the
 * host cancels: everything back.
 */
export function refundFor(stay: Pick<Stay, "startDate">, record: CheckoutRecord, kind: RefundCase, now: Date): { amount: number; rule: RefundRule } {
  const paid = record.deposit + (record.restStatus === "paid" ? (record.rest ?? 0) : 0) - (record.refunds ?? []).reduce((a, r) => a + r.amount, 0);
  if (kind === "hostCancels") return { amount: paid, rule: "hostCancels" };
  const afterStartCheck = now.toISOString().slice(0, 10) >= startCheckDate(stay);
  if (kind === "takenOver") return { amount: Math.max(0, paid - record.fee), rule: "takenOver" };
  if (afterStartCheck) return { amount: 0, rule: "afterStartCheck" };
  if (now.getTime() - new Date(record.depositPaidAt).getTime() <= CHECKOUT_POLICY.fullRefundHours * HOUR) return { amount: paid, rule: "within48h" };
  return { amount: 0, rule: "depositKept" };
}

/** What a person paid so far through the checkout. */
export const checkoutPaid = (record: CheckoutRecord) => record.deposit + (record.restStatus === "paid" ? (record.rest ?? 0) : 0);
