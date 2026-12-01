// Stripe on the server – TEST MODE ONLY (CLAUDE.md "Bezahlen im Stripe-Testmodus"). The secret key comes from .env (STRIPE_SECRET_KEY) and
// is used only if it is a test key (sk_test_…); anything else – or nothing – means the mock (the routes answer 503, the browser keeps its
// own simulation). The key is never logged, never sent to the browser, never in an answer.
import "server-only";
import Stripe from "stripe";

let client: Stripe | null | undefined;

/** The Stripe client, or null without a test key. */
export function stripeServer(): Stripe | null {
  if (client !== undefined) return client;
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  client = key.startsWith("sk_test_") ? new Stripe(key, { appInfo: { name: "Simpulo (test mode)" } }) : null;
  return client;
}

/** Currencies Stripe counts without minor units. */
const ZERO_DECIMAL = new Set(["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "UGX", "VND", "VUV", "XAF", "XOF", "XPF"]);
export const toMinor = (amount: number, currency: string) => Math.round(ZERO_DECIMAL.has(currency.toUpperCase()) ? amount : amount * 100);
export const fromMinor = (amount: number, currency: string) => (ZERO_DECIMAL.has(currency.toUpperCase()) ? amount : amount / 100);

/** The answer without a test key: the browser stays in mock mode. */
export const noStripe = () => Response.json({ error: "stripe_not_configured" }, { status: 503 });

/** A Stripe error's code and message for the browser – never the request or a key. */
export function stripeError(error: unknown, status = 400) {
  const e = error as { code?: string; decline_code?: string; message?: string; type?: string };
  return Response.json({ error: e.decline_code ?? e.code ?? e.type ?? "stripe_error", message: e.message ?? "" }, { status });
}

/** Metadata Stripe accepts: strings only, short. */
export function cleanMetadata(input: unknown): Record<string, string> {
  if (!input || typeof input !== "object") return {};
  return Object.fromEntries(
    Object.entries(input as Record<string, unknown>)
      .filter(([, v]) => v !== undefined && v !== null && v !== "")
      .slice(0, 20)
      .map(([k, v]) => [k.slice(0, 40), String(v).slice(0, 400)]),
  );
}
