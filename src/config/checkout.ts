// Checkout with a deposit (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the one place for its numbers. Stripe runs in TEST mode only – keys
// come from .env (STRIPE_SECRET_KEY sk_test_…, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY pk_test_…); without them the mock with the same screens.
import { HOUSE_RULES } from "./houses";

export const CHECKOUT_POLICY = {
  /** Paid today; the rest at the start check */
  depositPercent: 20,
  /** The rest is charged this many days before the start (the start check, HOUSE_RULES.startCheckDaysBefore) */
  restDaysBefore: HOUSE_RULES.startCheckDaysBefore,
  /** Withdrawing within this many hours after the deposit: everything back */
  fullRefundHours: 48,
  /** The host's transfer per guest: this many hours after move-in, minus the service fee */
  payoutAfterHours: 24,
} as const;

/** Payment methods that can't be charged again later (no off-session rest) – then the rest goes out as a link. */
export const NON_REUSABLE_METHODS = ["klarna", "affirm", "afterpay_clearpay", "giropay", "eps", "p24", "alipay", "wechat_pay", "grabpay", "blik", "multibanco", "oxxo", "konbini", "paynow", "promptpay", "twint"] as const;

/** Stripe's own test cards (docs.stripe.com/testing) – the mock reacts to the same numbers, the Dev "Checkout test" lists them. */
export const TEST_CARDS = [
  { id: "success", number: "4242 4242 4242 4242" },
  { id: "declined", number: "4000 0000 0000 0002" },
  { id: "insufficient", number: "4000 0000 0000 9995" },
  { id: "authRequired", number: "4000 0025 0000 3155" },
  /** Attaches fine, every later (off-session) charge fails – for "the rest fails at the start check" */
  { id: "failsLater", number: "4000 0000 0000 0341" },
  { id: "sepa", number: "DE89 3704 0044 0532 0130 00" },
] as const;
export type TestCardId = (typeof TEST_CARDS)[number]["id"];
