// The money rules of a House (CLAUDE.md "Geldsystem") – pure, no clock (every "now" is passed in), no provider. Unit-tested in
// rules.test.ts. Amounts are whole units; a split always adds up exactly (largest remainder).
import type { HouseMoneyPlan, LedgerEntry, Member } from "./model";

const DAY = 86_400_000;
const HOUR = 3_600_000;
const ms = (iso: string) => Date.parse(iso.length === 10 ? `${iso}T00:00:00Z` : iso);
/** Whole units, half up – tolerant of float noise (3000 × 1.15 = 3449.9999…). */
export const round = (n: number) => Math.round(n + Math.sign(n) * 1e-9);
export const daysBetween = (from: string, to: string) => Math.max(0, Math.round((ms(to) - ms(from)) / DAY));
export const totalDays = (plan: Pick<HouseMoneyPlan, "startDate" | "endDate">) => Math.max(1, daysBetween(plan.startDate, plan.endDate));

/** `total` split by `weights`, whole units, adding up to `total` exactly (the largest remainders get the leftover units). */
export function splitExact(total: number, weights: readonly number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map(Math.floor);
  let left = Math.round(total) - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, rest: r - Math.floor(r) })).toSorted((a, b) => b.rest - a.rest);
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k].i]++;
  return out;
}

export const feeOf = (plan: Pick<HouseMoneyPlan, "feePercent">, amount: number) => round((amount * plan.feePercent) / 100);
export const factorOf = (plan: Pick<HouseMoneyPlan, "factors">, tier: Member["tier"]) => plan.factors[tier];

/** A person's share when the House is full for its whole time: rent × factor ÷ Σ factors of every place. */
export function estimatedShare(plan: HouseMoneyPlan, tier: Member["tier"]): number {
  const sum = plan.places.reduce((n, t) => n + plan.factors[t], 0) || 1;
  return round((plan.rentTotal * plan.factors[tier]) / sum);
}

/** The deposit when the host says yes: the estimated share × the deposit rule. */
export const depositFor = (plan: HouseMoneyPlan, tier: Member["tier"]) => round((estimatedShare(plan, tier) * plan.depositPercent) / 100);

/** The most a person pays: factor × the cap base, pro rata by their days. */
export const capFor = (plan: HouseMoneyPlan, m: Pick<Member, "tier" | "from" | "to">) => round((plan.capBase * plan.factors[m.tier] * daysBetween(m.from, m.to)) / totalDays(plan));

/** The day of the start check: startCheckDays before the start. */
export const startCheckDate = (plan: HouseMoneyPlan) => new Date(ms(plan.startDate) - plan.startCheckDays * DAY).toISOString().slice(0, 10);

/** Still in the free window: within freeWithdrawHours of the yes. */
export const inFreeWindow = (plan: HouseMoneyPlan, m: Pick<Member, "acceptedAt">, now: string) => ms(now) - ms(m.acceptedAt) < plan.freeWithdrawHours * HOUR;

// ── The ledger, read ────────────────────────────────────────────────────────────────────────────────────────────────────────────

const ok = (e: LedgerEntry) => e.status === "succeeded" || e.status === "refunded";
const sumOf = (list: readonly LedgerEntry[]) => list.reduce((n, e) => n + e.amount, 0);

export interface PersonBalance {
  /** Rent paid in (deposit + rest), less what went back */
  rent: number;
  hostFee: number;
  fees: number;
  refunded: number;
  credited: number;
}

/** What one person has paid, net – always from the ledger. */
export function balanceOf(ledger: readonly LedgerEntry[], userId: string): PersonBalance {
  const mine = ledger.filter((e) => e.userId === userId && ok(e));
  const refunds = mine.filter((e) => e.type === "refund");
  const refundedOf = (type: LedgerEntry["type"]) => sumOf(refunds.filter((r) => ledger.find((x) => x.id === r.refersTo)?.type === type));
  const credited = sumOf(mine.filter((e) => e.type === "late_join_credit"));
  return {
    rent: sumOf(mine.filter((e) => e.type === "deposit" || e.type === "rest")) - refundedOf("deposit") - refundedOf("rest") - credited,
    hostFee: sumOf(mine.filter((e) => e.type === "host_fee")) - refundedOf("host_fee"),
    fees: sumOf(mine.filter((e) => e.type === "simpulo_fee")) - refundedOf("simpulo_fee"),
    refunded: sumOf(refunds),
    credited,
  };
}

/** The House's money: held for the host (rent and host fees paid, not yet released), released, Simpulo's fees. */
export function houseBalance(ledger: readonly LedgerEntry[]) {
  const people = [...new Set(ledger.filter((e) => e.type !== "release_to_host").map((e) => e.userId))];
  const paidIn = people.reduce((n, id) => {
    const b = balanceOf(ledger, id);
    return n + b.rent + b.hostFee;
  }, 0);
  const released = sumOf(ledger.filter((e) => e.type === "release_to_host" && e.status === "succeeded"));
  const fees = people.reduce((n, id) => n + balanceOf(ledger, id).fees, 0);
  return { held: paidIn - released, released, fees };
}

// ── The flows' maths ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Deposits kept from people who left after the free window: credited to the rent – the others pay that much less. */
export function forfeited(members: readonly Member[], ledger: readonly LedgerEntry[]): number {
  return members.filter((m) => m.status === "withdrawn").reduce((n, m) => n + balanceOf(ledger, m.userId).rent, 0);
}

export interface FinalShare {
  userId: string;
  /** The rent share for their days (rent × factor × days ÷ Σ), capped */
  share: number;
  cap: number;
  capped: boolean;
}

/**
 * The final price per person: the rent (less forfeited deposits) split by factor × days of everyone in, each capped at their cap – what's
 * above a cap the host carries (`hostCarries`).
 */
export function finalShares(plan: HouseMoneyPlan, members: readonly Member[], ledger: readonly LedgerEntry[] = []): { shares: FinalShare[]; hostCarries: number; rent: number } {
  const active = members.filter((m) => m.status === "in");
  const rent = Math.max(0, plan.rentTotal - forfeited(members, ledger));
  const raw = splitExact(rent, active.map((m) => plan.factors[m.tier] * daysBetween(m.from, m.to)));
  const shares = active.map((m, i) => {
    const cap = capFor(plan, m);
    return { userId: m.userId, share: Math.min(raw[i], cap), cap, capped: raw[i] > cap };
  });
  return { shares, hostCarries: rent - shares.reduce((n, s) => n + s.share, 0), rent };
}

/** The start check per person: the final share and the rest to charge (negative: to refund) – the deposit counted. */
export function startCheckOf(plan: HouseMoneyPlan, members: readonly Member[], ledger: readonly LedgerEntry[]) {
  const { shares, hostCarries } = finalShares(plan, members, ledger);
  return { hostCarries, rows: shares.map((s) => ({ ...s, paid: balanceOf(ledger, s.userId).rent, rest: s.share - balanceOf(ledger, s.userId).rent })) };
}

/**
 * Someone joins after the start check: they pay their share for their remaining days; everyone else gets back what their share drops by
 * (a partial refund each). Returns the newcomer's charge and the credits.
 */
export function lateJoinAfterStart(plan: HouseMoneyPlan, members: readonly Member[], newcomer: Member, ledger: readonly LedgerEntry[]) {
  const before = finalShares(plan, members, ledger).shares;
  const after = finalShares(plan, [...members, newcomer], ledger).shares;
  const credits = before.flatMap((b) => {
    const now = after.find((a) => a.userId === b.userId)!;
    const paid = balanceOf(ledger, b.userId).rent;
    const back = Math.max(0, Math.min(paid, paid - now.share));
    return back > 0 ? [{ userId: b.userId, amount: back }] : [];
  });
  return { charge: after.find((a) => a.userId === newcomer.userId)!.share, credits };
}

/** Leaving: in the free window everything back; after it the deposit stays (credited to the rent) – nothing back. */
export function withdrawalOf(plan: HouseMoneyPlan, member: Member, now: string): "fullRefund" | "forfeit" {
  return inFreeWindow(plan, member, now) ? "fullRefund" : "forfeit";
}
