// The money system of a House (CLAUDE.md "Geldsystem"): the plan, the members, the ledger and the host's payout account. Plain data – the
// rules are in rules.ts (pure), the flow in houseMoney.ts, the payment engine behind provider.ts. Balances are never stored: they're always
// computed from the ledger (rules.ts balancesOf).
import type { RoomTier } from "@/config/houses";

/** What a House's money follows. Amounts in whole units of `currency`. */
export interface HouseMoneyPlan {
  houseId: string;
  /** The rent of the whole place for the whole House */
  rentTotal: number;
  currency: string;
  /** YYYY-MM-DD; `endDate` the day everyone leaves (nights = days between) */
  startDate: string;
  endDate: string;
  /** Every place (bed) of the House with its tier – a shared room counts twice (CLAUDE.md "Preis pro Zimmer über Stufen") */
  places: RoomTier[];
  /** The tiers' factors (config/houses.ts ROOM_FACTORS, the Admin's over them) */
  factors: Record<RoomTier, number>;
  /** The most one person pays for the whole House at factor 1 (the cap base); per tier × factor, pro rata by days */
  capBase: number;
  /** The deposit: this share of a person's estimated price (Admin, default 20 %) */
  depositPercent: number;
  /** The start check this many days before the start (default 7, per House) */
  startCheckDays: number;
  /** "Book the place" needs at least this many in (the host included) */
  minCrew: number;
  /** Hosted Houses: the host fee per person; Crew Houses 0 */
  hostFeePerPerson: number;
  /** Optional extras (CLAUDE.md "Move-in-Konfigurator"): each guest adds what they want – its price per person goes to the host fee */
  extras?: { id: string; price: number }[];
  /** Simpulo's fee on every payment – the stay's blended percent from the fee steps (lib/fees.ts feeForStay; 10 % up to three months) */
  feePercent: number;
  hostId: string;
  /** The free-withdrawal window after a deposit (48 h) */
  freeWithdrawHours: number;
}

export interface Member {
  userId: string;
  tier: RoomTier;
  /** YYYY-MM-DD, within the House */
  from: string;
  to: string;
  /** ISO – when the host said yes (the deposit is charged then) */
  acceptedAt: string;
  status: "in" | "withdrawn";
  withdrawnAt?: string;
  /** The rest couldn't be charged: pay by link */
  actionNeeded?: boolean;
  /** The optional extras this member added in the move-in sheet (ids of plan.extras) */
  addOns?: string[];
}

/**
 * What a member owes the host: the fee everyone pays (an included offer) plus the extras they chose (CLAUDE.md "Move-in-Konfigurator") –
 * the one place for it, so the ledger's host_fee only ever holds what was chosen.
 */
export function hostFeeFor(plan: HouseMoneyPlan, member: Pick<Member, "addOns"> | undefined): number {
  const chosen = new Set(member?.addOns ?? []);
  return Math.max(0, plan.hostFeePerPerson) + (plan.extras ?? []).filter((x) => chosen.has(x.id)).reduce((n, x) => n + x.price, 0);
}

export const LEDGER_TYPES = ["deposit", "rest", "host_fee", "simpulo_fee", "refund", "release_to_host", "late_join_credit"] as const;
export type LedgerType = (typeof LEDGER_TYPES)[number];
export type LedgerStatus = "pending" | "succeeded" | "failed" | "refunded";

export interface LedgerEntry {
  id: string;
  houseId: string;
  type: LedgerType;
  /** The guest it's about (release_to_host: the host) */
  userId: string;
  /** Always positive; the type says the direction */
  amount: number;
  currency: string;
  status: LedgerStatus;
  /** ISO */
  at: string;
  /** The provider's reference (pi_…, re_…, tr_… – mock ids in the mock) */
  providerRef?: string;
  /** refund / late_join_credit: the entry it gives back; release: what it releases */
  refersTo?: string;
  note?: string;
}

export type HouseMoneyStatus = "planning" | "crew_joining" | "place_booked" | "start_checked" | "living" | "ended";

export interface HouseMoneyState {
  plan: HouseMoneyPlan;
  members: Member[];
  ledger: LedgerEntry[];
  status: HouseMoneyStatus;
  /** "Book the place": the proof's file name and when */
  booking?: { proof: string; at: string };
  startCheckedAt?: string;
  movedInAt?: string;
  cancelledAt?: string;
}

export type PayoutAccountStatus = "not_started" | "pending" | "verified" | "restricted";

/** A host's payout account – made once, for every House of theirs. */
export interface HostPayoutAccount {
  userId: string;
  status: PayoutAccountStatus;
  country: string;
  currency: string;
  kind: "crew" | "hosted";
  providerRef?: string;
}
