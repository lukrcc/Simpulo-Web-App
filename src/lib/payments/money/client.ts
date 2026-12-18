// The money system in the browser (CLAUDE.md "Geld-Oberflächen"): one HouseMoney per House and one engine for all of them, kept in memory
// for the visit. A House is seeded once from the store's mock data (its paid payments become ledger entries, its dates and booking the
// state); from then on every screen reads the ledger and every action goes through HouseMoney – the move-in sheet, the host's payouts,
// "Book the place". The hosts' payout accounts are shared by all Houses (made once, for every House). Nothing is stored on the device.
// TODO(backend): the ledger and the accounts live in Firestore, HouseMoney runs in Cloud Functions; this file then only reads.
import { useSyncExternalStore } from "react";
import type { RoomTier } from "@/config/houses";
import { roomPriceFor } from "@/lib/houses/pricing";
import { roomsOf } from "@/lib/houses/rules";
import type { JoinRequest, Payment, Stay } from "@/lib/types";
import { HouseMoney } from "./houseMoney";
import { MockPaymentProvider } from "./mockProvider";
import { hostFeeFor, type HostPayoutAccount, type HouseMoneyPlan, type HouseMoneyState, type LedgerEntry, type Member, type PayoutAccountStatus } from "./model";
import type { PaymentProvider } from "./provider";
import { providerName } from "./providerOf";
import { StripePaymentProvider } from "./stripeProvider";
import { depositFor, estimatedShare, feeOf, inFreeWindow, startCheckDate } from "./rules";

const HOUR = 3_600_000;
/** The mock's review of a new payout account ("In review" → "Ready") */
const REVIEW_MS = 6_000;

const provider: PaymentProvider = providerName() === "stripe" ? new StripePaymentProvider() : new MockPaymentProvider(700, REVIEW_MS);
const houses = new Map<string, HouseMoney>();
const accounts = new Map<string, HostPayoutAccount>();
let version = 0;
const listeners = new Set<() => void>();
const bump = () => {
  version++;
  for (const l of listeners) l();
};

/** The mock engine (Dev: make the next call fail, set an account's state); null with Stripe. */
export const mockEngine = () => (provider instanceof MockPaymentProvider ? provider : null);

/** Re-render on every money change. */
export function useMoneyVersion() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => 0,
  );
}

/** Run an action of HouseMoney and tell the screens. */
export async function moneyAct<T>(fn: () => Promise<T> | T): Promise<T> {
  try {
    return await fn();
  } finally {
    bump();
  }
}

export interface SeedContext {
  payments: readonly Payment[];
  requests: readonly JoinRequest[];
  factors: Record<RoomTier, number>;
  /** Now (ISO) – the store's clock */
  now: string;
}

/** A person's tier: their room's (price per room by tier), else Standard. */
export function tierOf(stay: Stay, userId: string, requests: readonly JoinRequest[], factors: Record<RoomTier, number>): RoomTier {
  return roomPriceFor(stay, roomsOf(stay, requests), userId, factors)?.room.tier ?? "standard";
}

/** The House's state from the store's mock data – what has already happened, as ledger entries. */
function seed(stay: Stay, plan: HouseMoneyPlan, ctx: SeedContext): Omit<HouseMoneyState, "plan"> {
  const ledger: LedgerEntry[] = [];
  const members: Member[] = [];
  const today = ctx.now.slice(0, 10);
  const add = (type: LedgerEntry["type"], userId: string, amount: number, at: string, extra: Partial<LedgerEntry> = {}) => {
    if (amount > 0) ledger.push({ id: `le-${ledger.length + 1}`, houseId: stay.id, type, userId, amount, currency: plan.currency, status: "succeeded", at, providerRef: `seed_${stay.id}_${ledger.length + 1}`, ...extra });
  };
  for (const p of ctx.payments.filter((x) => x.stayId === stay.id && x.userId !== stay.hostId && (x.status === "paid" || x.status === "refunded"))) {
    const request = ctx.requests.find((r) => r.stayId === stay.id && r.userId === p.userId);
    const tier = tierOf(stay, p.userId, ctx.requests, ctx.factors);
    const at = p.checkout?.depositPaidAt ?? p.paidAt ?? request?.createdAt ?? ctx.now;
    // Optional extras: in the mock each guest added about every other one (fixed per person and extra).
    const seed = [...p.userId].reduce((n, c) => n + c.charCodeAt(0), 0);
    const addOns = (plan.extras ?? []).filter((_, i) => (seed + i) % 2 === 0).map((x) => x.id);
    members.push({ userId: p.userId, tier, from: request?.from ?? plan.startDate, to: request?.to ?? plan.endDate, acceptedAt: at, status: p.status === "refunded" ? "withdrawn" : "in", ...(addOns.length ? { addOns } : {}) });
    const deposit = depositFor(plan, tier);
    const restPaid = !p.checkout || p.checkout.restStatus === "paid";
    const rest = restPaid ? Math.max(0, estimatedShare(plan, tier) - deposit) : 0;
    add("deposit", p.userId, deposit, at);
    if (rest > 0) add("rest", p.userId, rest, p.checkout?.restPaidAt ?? at);
    if (restPaid) add("host_fee", p.userId, hostFeeFor(plan, { addOns }), at);
    add("simpulo_fee", p.userId, feeOf(plan, deposit + rest), at);
    if (p.status === "refunded") for (const e of ledger.filter((x) => x.userId === p.userId)) add("refund", p.userId, e.amount, at, { refersTo: e.id, note: "seed" });
  }
  const booked = stay.accommodationStatus === "locked";
  const startedAt = `${plan.startDate}T15:00:00.000Z`;
  const living = today >= plan.startDate && !stay.cancelledAt;
  const ended = today > plan.endDate || Boolean(stay.cancelledAt);
  // Released: everything 24 h after move-in; with the place booked, the deposits older than 48 h.
  for (const m of members.filter((x) => x.status === "in")) {
    const held = ledger.filter((e) => e.userId === m.userId && (e.type === "deposit" || e.type === "rest" || e.type === "host_fee")).reduce((n, e) => n + e.amount, 0);
    if (living && Date.parse(ctx.now) - Date.parse(startedAt) >= 24 * HOUR) add("release_to_host", m.userId, held, new Date(Date.parse(startedAt) + 24 * HOUR).toISOString(), { note: "after_move_in" });
    else if (booked && !inFreeWindow(plan, m, ctx.now)) add("release_to_host", m.userId, ledger.find((e) => e.userId === m.userId && e.type === "deposit")?.amount ?? 0, ctx.now, { note: "deposit" });
  }
  const status = ended ? "ended" : living ? "living" : booked && today >= startCheckDate(plan) ? "start_checked" : booked ? "place_booked" : members.length > 0 ? "crew_joining" : "planning";
  return {
    members,
    ledger,
    status,
    ...(booked && { booking: { proof: "", at: stay.createdAt ?? ctx.now } }),
    ...((status === "start_checked" || living) && { startCheckedAt: `${startCheckDate(plan)}T09:00:00.000Z` }),
    ...(living && { movedInAt: startedAt }),
    ...(stay.cancelledAt && { cancelledAt: stay.cancelledAt }),
  };
}

/** The House's money – made (and seeded) the first time a screen asks. */
export function moneyOf(stay: Stay, plan: HouseMoneyPlan, ctx: SeedContext): HouseMoney {
  const known = houses.get(stay.id);
  if (known) {
    // The plan can change (Admin: the deposit rule; the host edits the House) – the ledger stays.
    known.state.plan = plan;
    return known;
  }
  const money = HouseMoney.restore(plan, provider, seed(stay, plan, ctx));
  money.accounts = accounts;
  houses.set(stay.id, money);
  return money;
}

// ── The hosts' payout accounts (once per host, for every House) ──

/** The account's state – the mock's review moves on by itself ("In review" → "Ready"). */
export function hostAccountOf(userId: string): HostPayoutAccount | null {
  return accounts.get(userId) ?? null;
}

/** The ONE payout status of a host (CLAUDE.md "Settings › Your rentals"): this visit's account, else what the profile knows. HostPayoutsCard and
 *  Settings › Your rentals read only this. */
export function payoutStatusOf(user: { id: string; verification?: { payoutStatus?: PayoutAccountStatus } } | undefined): PayoutAccountStatus {
  if (!user) return "not_started";
  return accounts.get(user.id)?.status ?? user.verification?.payoutStatus ?? "not_started";
}

async function refresh(userId: string) {
  const a = accounts.get(userId);
  if (!a?.providerRef) return;
  const status = await provider.getHostAccountStatus(a.providerRef);
  if (status !== a.status) {
    accounts.set(userId, { ...a, status });
    bump();
  }
}

/** The onboarding is done (the slot): the account is made and goes into review. */
export async function finishHostOnboarding(input: Omit<HostPayoutAccount, "status" | "providerRef">, needsInfo = false): Promise<HostPayoutAccount> {
  const made = await provider.createHostAccount({ userId: input.userId, country: input.country, currency: input.currency });
  const account: HostPayoutAccount = { ...input, status: made.status, providerRef: made.ref };
  accounts.set(input.userId, account);
  bump();
  window.setTimeout(() => {
    // Dev "Payouts: Action needed": after the review, Stripe asks for one more thing.
    if (needsInfo) {
      mockEngine()?.setHostAccountStatus(made.ref, "restricted");
      accounts.set(input.userId, { ...account, status: "restricted" });
      bump();
    } else void refresh(input.userId);
  }, REVIEW_MS + 50);
  return account;
}

/** "Needs info" answered (the slot again): back to review. */
export async function resolveHostAccount(userId: string): Promise<void> {
  const a = accounts.get(userId);
  if (!a?.providerRef) return;
  mockEngine()?.setHostAccountStatus(a.providerRef, "verified");
  accounts.set(userId, { ...a, status: "verified" });
  bump();
}

export async function hostBalanceOf(userId: string) {
  const a = accounts.get(userId);
  return a?.providerRef ? provider.getHostBalance(a.providerRef) : null;
}

/** Every House of a host that has money in it – for the payouts card across Houses (Settings). */
export function moneyOfHost(hostId: string): HouseMoney[] {
  return [...houses.values()].filter((m) => m.state.plan.hostId === hostId);
}

export type { PayoutAccountStatus };
