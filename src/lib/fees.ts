// Simpulo's fees – THE ONE SOURCE (CLAUDE.md "Gebühren zentral", DECISIONS.md "Gebühren"). Every fee number in the code reads from here:
// SUPPLY_FEES (providers of places), DEMAND_FEES (the people who use a House) and OPEN_FEES (not decided yet). config/policies.ts FEE_MODEL,
// the price calculator, the pay mock, HouseMoney and Admin › Vision › Herzstück all read these constants – no fee figures hard in the code.
// Ground rule: providers pay nothing at the start; members pay 10 %, less on long stays (from month 4: 8 %, from month 6: 5 %); whoever
// earns pays 10 % on what they earn; price and place don't matter.
// This file imports nothing from config (config/policies.ts imports from here). Below: the money rules of a House, in its currency. Mock only.

import { convert, isCurrency } from "@/lib/currency";

/** One provider fee: what applies now (`current`, percent) and later (`planned`: a percent, a range, or null = nothing planned). */
export interface SupplyFee {
  current: number;
  planned: number | { min: number; max: number } | null;
  /** "forever": stays at `current` for good (founding owners) */
  forever?: boolean;
}

/** Providers (Anbieter), now | later: everyone at 0 % today; the later ranges are only a plan. */
export const SUPPLY_FEES = {
  // CLAUDE.md "Eigentümer-Onboarding": founding owners 0 % for FOUNDING_OWNER_MONTHS, then OWNER_FEE (below).
  founding_owner: { current: 0, planned: 5 },
  private_owner: { current: 0, planned: { min: 0, max: 3 } },
  villa_manager: { current: 0, planned: { min: 3, max: 5 } },
  furnished_city: { current: 0, planned: { min: 2, max: 3 } },
} as const satisfies Record<string, SupplyFee>;
export type SupplyFeeKey = keyof typeof SUPPLY_FEES;

/** Owners of Simpulo Places (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): founding owners pay nothing for their first
 *  FOUNDING_OWNER_MONTHS months, later OWNER_FEE of the rent (a plan – SUPPLY_FEES above still shows 0 % for founding owners forever;
 *  Lukas decides). Guests keep paying their 10 % service fee. Shares (0–1), not percent. */
export const FOUNDING_OWNER_FEE = 0;
export const FOUNDING_OWNER_MONTHS = 12;
export const OWNER_FEE = 0.05;

/** The owner's fee share for a payout `monthsSinceListing` months after the place went live. */
export const ownerFeeRate = (monthsSinceListing: number): number => (monthsSinceListing < FOUNDING_OWNER_MONTHS ? FOUNDING_OWNER_FEE : OWNER_FEE);

/** Tools for providers (calendar, listing, payouts) are free. */
export const SUPPLY_TOOLS_FREE = true;

/** One step of the members' fee by the length of the person's OWN stay: months fromMonth…toMonth (null = and later) pay `percent`. */
export interface FeeTier {
  fromMonth: number;
  toMonth: number | null;
  percent: number;
}

/**
 * The members' fee per person – independent of place and price, stepped by the length of their own stay (values provisional):
 * month 1–3 10 % · month 4–5 8 % · from month 6 5 %.
 */
export const DEMAND_FEE_TIERS: readonly FeeTier[] = [
  { fromMonth: 1, toMonth: 3, percent: 10 },
  { fromMonth: 4, toMonth: 5, percent: 8 },
  { fromMonth: 6, toMonth: null, percent: 5 },
];

/** Users (Mitglieder): the crew host pays like a member; a hosted host like a member + 10 % on what they earn. */
export const DEMAND_FEES = {
  member: { tiers: DEMAND_FEE_TIERS, onEarningsPercent: 0 },
  crew_host: { tiers: DEMAND_FEE_TIERS, onEarningsPercent: 0 },
  hosted_host: { tiers: DEMAND_FEE_TIERS, onEarningsPercent: 10 },
} as const;
export type DemandFeeKey = keyof typeof DEMAND_FEES;

/**
 * The Simpulo service (CLAUDE.md "Preisanzeige – Endpreise überall"): one rate for everyone today, capped per person and month (EUR, shorter
 * stays prorated by nights / 30). The host pays no service on their own share (config/policies.ts HOST_PAYS_FEE_ON_OWN_ROOM).
 */
export const SIMPULO_FEE = 0.1;
export const SIMPULO_FEE_CAP_PER_PERSON_MONTH = 120;
/** The steps by the length of the person's own stay – prepared, off: while off every month pays SIMPULO_FEE. */
export const FEE_TIERS_BY_DURATION = DEMAND_FEE_TIERS;
export const FEE_TIERS_ENABLED = false;

/** The fee percent in a person's n-th month of their own stay (1-based). */
export function feePercentForMonth(personMonthIndex: number): number {
  if (!FEE_TIERS_ENABLED) return Math.round(SIMPULO_FEE * 100);
  const m = Math.max(1, Math.floor(personMonthIndex));
  return (DEMAND_FEE_TIERS.find((t) => m >= t.fromMonth && (t.toMonth === null || m <= t.toMonth)) ?? DEMAND_FEE_TIERS[DEMAND_FEE_TIERS.length - 1]).percent;
}

/** The fee on one month's share in a person's n-th month (1-based) – unrounded. THE fee formula; everything else builds on it. */
export function feeForMonth(personMonthIndex: number, share: number): number {
  return share > 0 ? (share * feePercentForMonth(personMonthIndex)) / 100 : 0;
}

/** The percent of the first month (10 %) – where one number is shown (texts, a place's monthly price). */
export const FIRST_MONTH_FEE_PERCENT = feePercentForMonth(1);

/** A stay's length in months, for the fee steps: 30-night months, rounded, at least 1. */
export function stayMonths(stay: { startDate?: string | null; endDate?: string | null }): number {
  if (!stay.startDate || !stay.endDate) return 1;
  const nights = Math.round((Date.parse(stay.endDate) - Date.parse(stay.startDate)) / 86_400_000);
  return Math.max(1, Math.round(nights / 30));
}

/** The fee over a whole stay: the share split evenly over its months, each month at its step. Unrounded. */
export function feeForStay(share: number, months = 1): number {
  const n = Math.max(1, Math.round(months));
  let fee = 0;
  for (let i = 1; i <= n; i++) fee += feeForMonth(i, share / n);
  return fee;
}

/** Monthly billing (stays over a month are paid monthly in advance): per month the share, the fee, the total. */
export function monthlyPlan(monthlyShare: number, months: number): { month: number; share: number; percent: number; fee: number; total: number }[] {
  return Array.from({ length: Math.max(1, Math.round(months)) }, (_, i) => {
    const fee = Math.round(feeForMonth(i + 1, monthlyShare));
    return { month: i + 1, share: monthlyShare, percent: feePercentForMonth(i + 1), fee, total: monthlyShare + fee };
  });
}

/** Billing: stays over one month are paid monthly in advance (the month's share + its fee). The open points are listed with status "offen". */
export const BILLING = {
  monthlyInAdvanceOverMonths: 1,
  open: {
    dueDate: { status: "offen", proposal: "14 Tage vorher" },
    failedPayment: { status: "offen", proposal: "Erinnerung → Frist → Platz ausschreiben" },
    earlyMoveOut: { status: "offen", proposal: "bis Ende des Zeitraums oder Seat transfer" },
    deposit: { status: "offen", proposal: "Kaution bei langen Aufenthalten" },
  },
} as const;

/** Limits of the fee per guest and booking: at least `minEur` (converted); a cap prepared, off. */
export const SERVICE_FEE_LIMITS = { minEur: 5, cap: { enabled: false, eur: 150 } } as const;

/** Open points (status "offen") – options under discussion, nothing applies yet. */
export const OPEN_FEES = {
  founding_host_earnings: { status: "offen", options: ["evtl. 0 % für 12 Monate"] },
  private_house: { status: "offen", options: ["10 %", "5 %", "fester Betrag"] },
  team_house: { status: "offen", options: ["später"] },
} as const;
export type OpenFeeKey = keyof typeof OPEN_FEES;
/** Alias as named in the decision. */
export const OPEN = OPEN_FEES;

/** The first month's fee as a rate (10 %) – for estimates that have no stay length. */
export const GUEST_FEE_RATE = FIRST_MONTH_FEE_PERCENT / 100;

/** The optional host fee (a setting in Open a House, off by default) is at most the stay share itself. */
export const HOST_FEE_MAX_RATE = 1;
/** What Simpulo keeps of a host fee (DEMAND_FEES.hosted_host.onEarningsPercent); the rent shares pass on in full. */
export const PLATFORM_COMMISSION_RATE = DEMAND_FEES.hosted_host.onEarningsPercent / 100;

/**
 * The guest's service fee on a share, in the House's currency: the fee steps (feeForStay, by month of the stay) of it, at least SERVICE_FEE_LIMITS.minEur
 * (converted) per guest and booking, at most the cap when it is switched on (SERVICE_FEE_LIMITS.cap, off today).
 */
export function guestFee(share: number, currency: string = "EUR", months = 1, nights?: number): number {
  if (share <= 0) return 0;
  const code = isCurrency(currency) ? currency : "EUR";
  const min = convert(SERVICE_FEE_LIMITS.minEur, "EUR", code);
  let fee = Math.max(feeForStay(share, months), min);
  // The cap per person and month, prorated by nights (a 2-week stay: half the monthly cap) – never below the minimum.
  const capEur = SIMPULO_FEE_CAP_PER_PERSON_MONTH * ((nights ?? Math.max(1, Math.round(months)) * 30) / 30);
  fee = Math.min(fee, Math.max(min, convert(capEur, "EUR", code)));
  if (SERVICE_FEE_LIMITS.cap.enabled) fee = Math.min(fee, convert(SERVICE_FEE_LIMITS.cap.eur, "EUR", code));
  return Math.round(fee);
}

/** A stay's nights (for the prorated cap); 30 without dates. */
export function stayNights(stay: { startDate?: string | null; endDate?: string | null }): number {
  if (!stay.startDate || !stay.endDate) return 30;
  return Math.max(1, Math.round((Date.parse(stay.endDate) - Date.parse(stay.startDate)) / 86_400_000));
}

/** The minimum service fee per guest and booking in a currency (SERVICE_FEE_LIMITS.minEur converted, rounded). */
export function minimumFee(currency: string = "EUR"): number {
  return Math.round(convert(SERVICE_FEE_LIMITS.minEur, "EUR", isCurrency(currency) ? currency : "EUR"));
}

/** Whether the minimum fee applies to a share (the percent alone would be lower) – the pay sheet then names the minimum, not the percent. */
export function isMinimumFee(share: number, currency: string = "EUR", months = 1): boolean {
  const code = isCurrency(currency) ? currency : "EUR";
  return share > 0 && feeForStay(share, months) < convert(SERVICE_FEE_LIMITS.minEur, "EUR", code);
}

/**
 * A per-person amount as guests see it everywhere (cards, House page, filters, share images): the share plus the service fee – the total
 * per person including the fee (Regel „Preis inklusive Gebühr“); the host fee stays its own line.
 */
export function withGuestFee(share: number, currency: string = "EUR", months = 1): number {
  return share > 0 ? share + guestFee(share, currency, months) : share;
}

/** The highest host fee a share allows. */
export function maxHostFee(share: number): number {
  return Math.floor(share * HOST_FEE_MAX_RATE);
}

/** What the host keeps of a host programme fee per guest, after Simpulo's commission. */
export function hostProgrammeEarning(fee: number): number {
  return Math.max(0, Math.round(fee * (1 - PLATFORM_COMMISSION_RATE)));
}

/** What one guest's payment is made of, and where it goes. */
export interface PaymentSplit {
  share: number;
  hostFee: number;
  fee: number;
  /** What the guest pays: share + host programme + guest fee */
  total: number;
  /** Simpulo's cut of the host programme */
  commission: number;
  /** Share + 90 % of the host programme */
  hostReceives: number;
  /** What Simpulo earns on this payment: guest fee + commission */
  revenue: number;
}

/**
 * The split of one payment. The host programme is capped at 30 % of the share; `hostFee` 0 (e.g. the host's own
 * share) means a plain stay payment.
 */
export function paymentSplit(share: number, hostFee = 0, currency: string = "EUR", months = 1): PaymentSplit {
  const programme = Math.min(Math.max(0, Math.round(hostFee)), maxHostFee(share));
  const fee = guestFee(share, currency, months);
  const commission = Math.round(programme * PLATFORM_COMMISSION_RATE);
  return {
    share,
    hostFee: programme,
    fee,
    total: share + programme + fee,
    commission,
    hostReceives: share + programme - commission,
    revenue: fee + commission,
  };
}

/** Only hosts allowed to (User.canChargeHostFee – pro hosts, and verified hosts of the original mock) charge a host fee. */
export function canChargeHostFee(host: { canChargeHostFee: boolean } | undefined): boolean {
  return host?.canChargeHostFee === true;
}
