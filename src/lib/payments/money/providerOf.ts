// Which engine: PAYMENTS_PROVIDER=mock|stripe (server), NEXT_PUBLIC_PAYMENTS_PROVIDER in the browser; unset: the mock. The money system
// itself never asks – it gets its engine from here (houseMoney.ts).
import { MockPaymentProvider } from "./mockProvider";
import type { PaymentProvider } from "./provider";
import { StripePaymentProvider } from "./stripeProvider";

export type ProviderName = "mock" | "stripe";

export function providerName(): ProviderName {
  const raw = (typeof process !== "undefined" ? (process.env.PAYMENTS_PROVIDER ?? process.env.NEXT_PUBLIC_PAYMENTS_PROVIDER) : undefined) ?? "mock";
  return raw === "stripe" ? "stripe" : "mock";
}

export function createProvider(name: ProviderName = providerName(), delayMs = 0): PaymentProvider {
  return name === "stripe" ? new StripePaymentProvider() : new MockPaymentProvider(delayMs);
}
