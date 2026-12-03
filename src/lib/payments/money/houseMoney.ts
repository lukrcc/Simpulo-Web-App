// HouseMoney – the one way into a House's money (CLAUDE.md "Geldsystem"). It holds the House's state (plan, members, ledger, status), runs
// the flow and calls the payment engine; nothing outside lib/payments calls an engine. The maths are pure (rules.ts); every time is passed in
// (`now`, ISO) – the money simulator and the tests move the clock themselves.
//
// planning → crew_joining → place_booked → start_checked → living → ended
//   · yes by the host: the guest pays the deposit (estimated share by tier × the deposit rule) + Simpulo's fee; 48 h to leave for free
//   · "Book the place": proof uploaded, the minimum crew reached; deposits older than 48 h go to the host
//   · start check: the final price per person (tier × days, capped), rest = final − deposit, charged on the saved method; a failure →
//     "action needed" and a pay link
//   · move-in + 24 h: everything still held goes to the host
//   · a late joiner before the start check: only a new calculation (their own deposit as everyone's); after it: they pay their share for
//     the days left, everyone else gets the difference back
//   · leaving after 48 h (before the start check): the deposit stays and is credited to the rent
//   · the host cancels: every payment back in full
import { hostFeeFor, type HostPayoutAccount, type HouseMoneyPlan, type HouseMoneyState, type HouseMoneyStatus, type LedgerEntry, type LedgerType, type Member } from "./model";
import type { PaymentProvider } from "./provider";
import { balanceOf, depositFor, feeOf, houseBalance, inFreeWindow, lateJoinAfterStart, startCheckOf, totalDays, withdrawalOf } from "./rules";

const HOUR = 3_600_000;
const ms = (iso: string) => Date.parse(iso.length === 10 ? `${iso}T00:00:00Z` : iso);

export type MoneyEvent = { ok: true; note: string } | { ok: false; reason: string };

export class HouseMoney {
  state: HouseMoneyState;
  /** The hosts' payout accounts (once per host, for every House) */
  accounts = new Map<string, HostPayoutAccount>();
  /** The saved payment method per guest (the rest at the start check) */
  private methods = new Map<string, string>();
  /** The engine's payment of each ledger entry (for refunds) */
  private payments = new Map<string, string>();
  private n = 0;

  constructor(
    plan: HouseMoneyPlan,
    private provider: PaymentProvider,
  ) {
    this.state = { plan, members: [], ledger: [], status: "planning" };
  }

  /** A House whose money already happened (the mock data seeded from the store – client.ts): the state as it is. */
  static restore(plan: HouseMoneyPlan, provider: PaymentProvider, state: Omit<HouseMoneyState, "plan">): HouseMoney {
    const money = new HouseMoney(plan, provider);
    money.state = { ...state, plan };
    money.n = state.ledger.length;
    return money;
  }

  private entry(type: LedgerType, userId: string, amount: number, now: string, extra: Partial<LedgerEntry> = {}): LedgerEntry {
    const e: LedgerEntry = { id: `le-${++this.n}`, houseId: this.state.plan.houseId, type, userId, amount, currency: this.state.plan.currency, status: "pending", at: now, ...extra };
    this.state.ledger = [...this.state.ledger, e];
    return e;
  }
  private set(e: LedgerEntry, patch: Partial<LedgerEntry>) {
    Object.assign(e, patch);
    this.state.ledger = [...this.state.ledger];
  }
  private setStatus(next: HouseMoneyStatus) {
    this.state.status = next;
  }
  private member(userId: string) {
    return this.state.members.find((m) => m.userId === userId);
  }

  /** A charge as ledger entries: the rent part (deposit / rest), the host fee, Simpulo's fee – one payment, so one fate. */
  private async charge(userId: string, parts: { type: LedgerType; amount: number }[], now: string, how: { saved?: boolean; description: string }): Promise<boolean> {
    const plan = this.state.plan;
    const rentPart = parts.filter((p) => p.type === "deposit" || p.type === "rest").reduce((n, p) => n + p.amount, 0);
    const all = [...parts.filter((p) => p.amount > 0), ...(rentPart + parts.filter((p) => p.type === "host_fee").reduce((n, p) => n + p.amount, 0) > 0 ? [{ type: "simpulo_fee" as const, amount: feeOf(plan, rentPart) }] : [])].filter((p) => p.amount > 0);
    if (all.length === 0) return true;
    const total = all.reduce((n, p) => n + p.amount, 0);
    const entries = all.map((p) => this.entry(p.type, userId, p.amount, now));
    const method = this.methods.get(userId);
    const result = how.saved && method
      ? await this.provider.chargeSavedMethod({ houseId: plan.houseId, userId, methodRef: method, amount: total, currency: plan.currency, description: how.description })
      : await this.provider.createGuestPayment({ houseId: plan.houseId, userId, amount: total, currency: plan.currency, description: how.description });
    for (const e of entries) {
      this.set(e, result.ok ? { status: "succeeded", providerRef: result.ref } : { status: "failed", note: result.error });
      if (result.ok && result.ref) this.payments.set(e.id, result.ref);
    }
    if (result.ok && result.ref && !how.saved) {
      const saved = await this.provider.savePaymentMethod({ userId, paymentRef: result.ref });
      if (saved.ok && saved.methodRef) this.methods.set(userId, saved.methodRef);
    }
    return result.ok;
  }

  private async refundEntry(e: LedgerEntry, amount: number, now: string, reason: string) {
    const ref = this.payments.get(e.id);
    const r = ref ? await this.provider.refund({ paymentRef: ref, amount, reason }) : { ok: true, ref: undefined };
    this.entry("refund", e.userId, amount, now, { refersTo: e.id, status: r.ok ? "succeeded" : "failed", providerRef: r.ref, note: reason });
    if (r.ok && amount >= e.amount) this.set(e, { status: "refunded" });
  }

  // ── The host's payout account ──

  async ensureHostAccount(input: Omit<HostPayoutAccount, "status" | "providerRef">): Promise<HostPayoutAccount> {
    const known = this.accounts.get(input.userId);
    if (known) return known;
    const made = await this.provider.createHostAccount({ userId: input.userId, country: input.country, currency: input.currency });
    const account: HostPayoutAccount = { ...input, status: made.status, providerRef: made.ref };
    this.accounts.set(input.userId, account);
    return account;
  }

  private async release(userId: string, amount: number, now: string, note: string) {
    if (amount <= 0) return;
    const plan = this.state.plan;
    const account = this.accounts.get(plan.hostId) ?? (await this.ensureHostAccount({ userId: plan.hostId, country: "", currency: plan.currency, kind: plan.hostFeePerPerson > 0 || (plan.extras?.length ?? 0) > 0 ? "hosted" : "crew" }));
    const r = await this.provider.releaseToHostBank({ hostRef: account.providerRef ?? "", amount, currency: plan.currency, houseId: plan.houseId });
    this.entry("release_to_host", userId, amount, now, { status: r.ok ? "succeeded" : "failed", providerRef: r.ref, note });
  }

  /** What's held for one person and not yet released to the host. */
  private heldFor(userId: string) {
    const b = balanceOf(this.state.ledger, userId);
    const released = this.state.ledger.filter((e) => e.type === "release_to_host" && e.userId === userId && e.status === "succeeded").reduce((n, e) => n + e.amount, 0);
    return b.rent + b.hostFee - released;
  }

  // ── The flow ──

  /** The host says yes: the deposit (and, after the start check, the late joiner's share). */
  async accept(m: Omit<Member, "status" | "acceptedAt"> & { acceptedAt?: string }, now: string): Promise<MoneyEvent> {
    const s = this.state;
    if (s.status === "living" || s.status === "ended") return { ok: false, reason: "closed" };
    const member: Member = { ...m, acceptedAt: m.acceptedAt ?? now, status: "in" };
    if (s.status === "start_checked") {
      // After the start check: they pay their share for their days now; everyone else gets the difference back.
      const { charge, credits } = lateJoinAfterStart(s.plan, s.members, member, s.ledger);
      s.members = [...s.members, member];
      const paid = await this.charge(member.userId, [{ type: "rest", amount: charge }, { type: "host_fee", amount: hostFeeFor(s.plan, member) }], now, { description: "Late join" });
      if (!paid) {
        s.members = s.members.filter((x) => x.userId !== member.userId);
        return { ok: false, reason: "payment_failed" };
      }
      for (const c of credits) {
        const target = s.ledger.findLast((e) => e.userId === c.userId && (e.type === "rest" || e.type === "deposit") && e.status === "succeeded");
        const ref = target && this.payments.get(target.id);
        const r = ref ? await this.provider.refund({ paymentRef: ref, amount: c.amount, reason: "late_join_credit" }) : { ok: true, ref: undefined };
        this.entry("late_join_credit", c.userId, c.amount, now, { status: r.ok ? "succeeded" : "failed", providerRef: r.ref, refersTo: target?.id, note: member.userId });
      }
      return { ok: true, note: `late join: ${charge} · ${credits.length} credits` };
    }
    s.members = [...s.members, member];
    const ok = await this.charge(member.userId, [{ type: "deposit", amount: depositFor(s.plan, member.tier) }], now, { description: "Deposit" });
    if (!ok) {
      s.members = s.members.filter((x) => x.userId !== member.userId);
      return { ok: false, reason: "payment_failed" };
    }
    if (s.status === "planning") this.setStatus("crew_joining");
    return { ok: true, note: "deposit" };
  }

  /** A guest leaves: in the free window everything back; after it the deposit stays (credited to the rent). */
  async withdraw(userId: string, now: string): Promise<MoneyEvent> {
    const s = this.state;
    const m = this.member(userId);
    if (!m || m.status !== "in") return { ok: false, reason: "not_in" };
    if (s.status === "living" || s.status === "ended") return { ok: false, reason: "closed" };
    const kind = withdrawalOf(s.plan, m, now);
    if (kind === "fullRefund") {
      for (const e of s.ledger.filter((x) => x.userId === userId && x.status === "succeeded" && x.type !== "refund" && x.type !== "release_to_host" && x.type !== "late_join_credit")) await this.refundEntry(e, e.amount, now, "free_withdrawal");
    }
    s.members = s.members.map((x) => (x.userId === userId ? { ...x, status: "withdrawn", withdrawnAt: now } : x));
    return { ok: true, note: kind };
  }

  /** "Book the place": the proof, the minimum crew; deposits older than 48 h go to the host. */
  async bookPlace(proof: string, now: string): Promise<MoneyEvent> {
    const s = this.state;
    if (s.status !== "crew_joining" && s.status !== "planning") return { ok: false, reason: "wrong_state" };
    const inCount = 1 + s.members.filter((m) => m.status === "in").length;
    if (inCount < s.plan.minCrew) return { ok: false, reason: "min_crew" };
    if (!proof.trim()) return { ok: false, reason: "no_proof" };
    s.booking = { proof, at: now };
    for (const m of s.members.filter((x) => x.status === "in" && !inFreeWindow(s.plan, x, now))) await this.release(m.userId, this.heldFor(m.userId), now, "deposit");
    this.setStatus("place_booked");
    return { ok: true, note: "booked" };
  }

  /** The start check: the final price per person, the rest charged on the saved method (a failure: action needed). */
  async startCheck(now: string): Promise<MoneyEvent> {
    const s = this.state;
    if (s.status !== "place_booked") return { ok: false, reason: "wrong_state" };
    const check = startCheckOf(s.plan, s.members, s.ledger);
    for (const row of check.rows) {
      if (row.rest > 0) {
        const paid = await this.charge(row.userId, [{ type: "rest", amount: row.rest }, { type: "host_fee", amount: hostFeeFor(s.plan, this.member(row.userId)) }], now, { saved: true, description: "Rest" });
        if (!paid) s.members = s.members.map((m) => (m.userId === row.userId ? { ...m, actionNeeded: true } : m));
      } else {
        if (hostFeeFor(s.plan, this.member(row.userId)) > 0) await this.charge(row.userId, [{ type: "host_fee", amount: hostFeeFor(s.plan, this.member(row.userId)) }], now, { saved: true, description: "Host fee" });
        // The deposit was more than the final share: the difference back.
        if (row.rest < 0) {
          const deposit = s.ledger.findLast((e) => e.userId === row.userId && e.type === "deposit" && e.status === "succeeded");
          if (deposit) await this.refundEntry(deposit, -row.rest, now, "final_below_deposit");
        }
      }
    }
    s.startCheckedAt = now;
    this.setStatus("start_checked");
    return { ok: true, note: `host carries ${check.hostCarries}` };
  }

  /** What a person still owes now: the rest (final share − rent paid) and the host fee not yet paid. */
  owed(userId: string) {
    const s = this.state;
    const row = startCheckOf(s.plan, s.members, s.ledger).rows.find((r) => r.userId === userId);
    const rest = Math.max(0, row?.rest ?? 0);
    const hostFee = Math.max(0, hostFeeFor(s.plan, this.member(userId)) - balanceOf(s.ledger, userId).hostFee);
    return { rest, hostFee, fee: rest + hostFee > 0 ? feeOf(s.plan, rest) : 0, share: row?.share ?? 0, total: rest + hostFee + (rest + hostFee > 0 ? feeOf(s.plan, rest) : 0) };
  }

  /** The pay link (a failed rest, or the rest paid by the guest themselves): what's owed, charged now. */
  async payRest(userId: string, now: string): Promise<MoneyEvent> {
    const s = this.state;
    const m = this.member(userId);
    if (!m || m.status !== "in") return { ok: false, reason: "nothing_due" };
    if (this.owed(userId).rest + this.owed(userId).hostFee <= 0) return { ok: false, reason: "nothing_due" };
    const row = startCheckOf(s.plan, s.members, s.ledger).rows.find((r) => r.userId === userId);
    const owed = Math.max(0, row?.rest ?? 0);
    const hostFeeDue = hostFeeFor(s.plan, this.member(userId)) - balanceOf(s.ledger, userId).hostFee;
    const ok = await this.charge(userId, [{ type: "rest", amount: owed }, { type: "host_fee", amount: Math.max(0, hostFeeDue) }], now, { description: "Rest by link" });
    if (ok) s.members = s.members.map((x) => (x.userId === userId ? { ...x, actionNeeded: false } : x));
    return ok ? { ok: true, note: "paid" } : { ok: false, reason: "payment_failed" };
  }

  /** Moving in: the House is lived in; 24 h later everything held goes to the host (releaseAfterMoveIn). */
  moveIn(now: string): MoneyEvent {
    if (this.state.status !== "start_checked") return { ok: false, reason: "wrong_state" };
    this.state.movedInAt = now;
    this.setStatus("living");
    return { ok: true, note: "living" };
  }

  async releaseAfterMoveIn(now: string): Promise<MoneyEvent> {
    const s = this.state;
    if (s.status !== "living" || !s.movedInAt) return { ok: false, reason: "wrong_state" };
    if (ms(now) - ms(s.movedInAt) < 24 * HOUR) return { ok: false, reason: "too_early" };
    const people = [...new Set(s.ledger.filter((e) => e.type === "deposit" || e.type === "rest" || e.type === "host_fee").map((e) => e.userId))];
    for (const id of people) await this.release(id, this.heldFor(id), now, "after_move_in");
    return { ok: true, note: "released" };
  }

  end(now: string): MoneyEvent {
    if (this.state.status !== "living") return { ok: false, reason: "wrong_state" };
    void now;
    this.setStatus("ended");
    return { ok: true, note: "ended" };
  }

  /** The host cancels: every payment back in full (Simpulo's fee too). */
  async hostCancel(now: string): Promise<MoneyEvent> {
    const s = this.state;
    if (s.status === "ended" || s.status === "living") return { ok: false, reason: "closed" };
    for (const e of s.ledger.filter((x) => x.status === "succeeded" && (x.type === "deposit" || x.type === "rest" || x.type === "host_fee" || x.type === "simpulo_fee"))) {
      const credited = s.ledger.filter((c) => c.type === "late_join_credit" && c.refersTo === e.id && c.status === "succeeded").reduce((n, c) => n + c.amount, 0);
      await this.refundEntry(e, e.amount - credited, now, "host_cancelled");
    }
    s.cancelledAt = now;
    this.setStatus("ended");
    return { ok: true, note: "cancelled" };
  }

  /** Everything the screens need, from the ledger. */
  summary() {
    const s = this.state;
    return {
      ...houseBalance(s.ledger),
      days: totalDays(s.plan),
      people: s.members.map((m) => ({ ...m, ...balanceOf(s.ledger, m.userId) })),
    };
  }
}
