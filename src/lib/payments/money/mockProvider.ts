// The mock engine (CLAUDE.md "Geldsystem"): everything succeeds after a short delay, unless a failure was asked for (failNext) – for the
// money simulator and the tests. Keeps nothing but its own ids and the hosts' balances, in memory.
import type { PayoutAccountStatus } from "./model";
import type { PaymentProvider, ProviderResult } from "./provider";

export type MockOperation = "createGuestPayment" | "savePaymentMethod" | "chargeSavedMethod" | "refund" | "releaseToHostBank";

export class MockPaymentProvider implements PaymentProvider {
  readonly name = "mock" as const;
  private n = 0;
  private failing = new Map<MockOperation, { times: number; error: string }>();
  private accounts = new Map<string, { status: PayoutAccountStatus; currency: string; available: number }>();

  /** When each account was made (the review: "pending" for reviewMs, then "verified") */
  private made = new Map<string, number>();

  /** delayMs: each call waits this long (0 in tests). reviewMs: a new payout account is "pending" this long (0: verified at once). */
  constructor(
    private delayMs = 0,
    private reviewMs = 0,
  ) {}

  /** Dev: set an account's state by hand ("restricted" – Stripe needs one more thing; "verified" again). */
  setHostAccountStatus(ref: string, status: PayoutAccountStatus) {
    const a = this.accounts.get(ref);
    if (a) a.status = status;
  }

  /** The next `times` calls of `op` fail with `error`. */
  failNext(op: MockOperation, times = 1, error = op === "chargeSavedMethod" ? "card_declined" : "payment_failed") {
    this.failing.set(op, { times, error });
  }

  private async run(op: MockOperation, prefix: string): Promise<ProviderResult> {
    if (this.delayMs > 0) await new Promise((r) => setTimeout(r, this.delayMs));
    const fail = this.failing.get(op);
    if (fail && fail.times > 0) {
      fail.times--;
      return { ok: false, error: fail.error };
    }
    return { ok: true, ref: `${prefix}_mock_${++this.n}` };
  }

  createGuestPayment() {
    return this.run("createGuestPayment", "pi");
  }
  async savePaymentMethod() {
    const r = await this.run("savePaymentMethod", "pm");
    return { ok: r.ok, methodRef: r.ref, error: r.error };
  }
  chargeSavedMethod() {
    return this.run("chargeSavedMethod", "pi");
  }
  refund() {
    return this.run("refund", "re");
  }
  async createHostAccount(input: { userId: string; country: string; currency: string }) {
    const ref = `acct_mock_${input.userId}`;
    if (!this.accounts.has(ref)) {
      this.accounts.set(ref, { status: this.reviewMs > 0 ? "pending" : "verified", currency: input.currency, available: 0 });
      this.made.set(ref, Date.now());
    }
    return { ref, status: this.accounts.get(ref)!.status };
  }
  async getHostAccountStatus(ref: string) {
    const a = this.accounts.get(ref);
    if (a?.status === "pending" && Date.now() - (this.made.get(ref) ?? 0) >= this.reviewMs) a.status = "verified";
    return a?.status ?? "not_started";
  }
  async releaseToHostBank(input: { hostRef: string; amount: number; currency: string; houseId: string }) {
    const r = await this.run("releaseToHostBank", "tr");
    if (r.ok) {
      const a = this.accounts.get(input.hostRef) ?? { status: "verified" as const, currency: input.currency, available: 0 };
      a.available += input.amount;
      this.accounts.set(input.hostRef, a);
    }
    return r;
  }
  async getHostBalance(hostRef: string) {
    const a = this.accounts.get(hostRef);
    return { available: a?.available ?? 0, pending: 0, currency: a?.currency ?? "EUR" };
  }
}
