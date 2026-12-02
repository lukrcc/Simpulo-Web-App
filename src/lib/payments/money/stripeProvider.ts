// The Stripe engine (CLAUDE.md "Geldsystem") – a frame only, nothing wired yet. Every method answers "not_implemented"; the TODOs name the
// Stripe objects. Keys only from the environment on the server (lib/stripe/server.ts) – never here.
import type { PayoutAccountStatus } from "./model";
import type { PaymentProvider, ProviderResult } from "./provider";

const NOT_YET: ProviderResult = { ok: false, error: "not_implemented" };

export class StripePaymentProvider implements PaymentProvider {
  readonly name = "stripe" as const;
  async createGuestPayment(): Promise<ProviderResult> {
    // TODO(stripe): PaymentIntent on the platform (amount, currency, customer, setup_future_usage: "off_session", transfer_group house_{id}).
    return NOT_YET;
  }
  async savePaymentMethod() {
    // TODO(stripe): the PaymentIntent's payment_method, attached to the customer (SetupIntent when there's no payment).
    return { ok: false, error: "not_implemented" };
  }
  async chargeSavedMethod(): Promise<ProviderResult> {
    // TODO(stripe): PaymentIntent with the saved payment_method, off_session: true, confirm: true; requires_action → a payment link.
    return NOT_YET;
  }
  async refund(): Promise<ProviderResult> {
    // TODO(stripe): Refund on the PaymentIntent (amount for a partial one).
    return NOT_YET;
  }
  async createHostAccount(input: { userId: string; country: string; currency: string }): Promise<{ ref: string; status: PayoutAccountStatus }> {
    // TODO(stripe): Connect Express account (country, default_currency), then an AccountLink for onboarding.
    return { ref: `acct_pending_${input.userId}`, status: "not_started" };
  }
  async getHostAccountStatus(): Promise<PayoutAccountStatus> {
    // TODO(stripe): Account.requirements / charges_enabled / payouts_enabled → not_started · pending · verified · restricted.
    return "not_started";
  }
  async releaseToHostBank(): Promise<ProviderResult> {
    // TODO(stripe): Transfer to the connected account (source_transaction = the guest's charge, transfer_group house_{id}).
    return NOT_YET;
  }
  async getHostBalance() {
    // TODO(stripe): Balance of the connected account (Stripe-Account header).
    return { available: 0, pending: 0, currency: "EUR" };
  }
}
