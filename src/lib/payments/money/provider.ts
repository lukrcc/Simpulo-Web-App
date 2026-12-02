// The payment engine behind a House's money (CLAUDE.md "Geldsystem") – one interface, two engines: the mock now, Stripe later. Nothing
// outside lib/payments calls an engine: everything goes through HouseMoney (houseMoney.ts). Chosen by PAYMENTS_PROVIDER=mock|stripe
// (providerOf.ts).
import type { PayoutAccountStatus } from "./model";

export interface ProviderResult {
  ok: boolean;
  /** The engine's reference (pi_…, re_…, tr_…) */
  ref?: string;
  /** Why it failed – "card_declined", "insufficient_funds", "not_implemented" … */
  error?: string;
}

export interface PaymentProvider {
  readonly name: "mock" | "stripe";
  /** A guest pays now (the deposit, a late joiner's share, a rest by link). */
  createGuestPayment(input: { houseId: string; userId: string; amount: number; currency: string; description: string }): Promise<ProviderResult>;
  /** Keep the method of a payment for later charges (the rest at the start check). */
  savePaymentMethod(input: { userId: string; paymentRef: string }): Promise<{ ok: boolean; methodRef?: string; error?: string }>;
  /** Charge a saved method without the guest (off-session). */
  chargeSavedMethod(input: { houseId: string; userId: string; methodRef: string; amount: number; currency: string; description: string }): Promise<ProviderResult>;
  /** Give back part of a payment or all of it. */
  refund(input: { paymentRef: string; amount: number; reason: string }): Promise<ProviderResult>;
  /** The host's payout account – once per host, for every House. */
  createHostAccount(input: { userId: string; country: string; currency: string }): Promise<{ ref: string; status: PayoutAccountStatus }>;
  getHostAccountStatus(ref: string): Promise<PayoutAccountStatus>;
  /** Move held money to the host's bank. */
  releaseToHostBank(input: { hostRef: string; amount: number; currency: string; houseId: string }): Promise<ProviderResult>;
  getHostBalance(hostRef: string): Promise<{ available: number; pending: number; currency: string }>;
}
