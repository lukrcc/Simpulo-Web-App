// A refund (Stripe TEST MODE) – the amount from the cancellation rules (lib/checkout.ts refundFor), computed before; the transfer to the host
// is reversed with it.
import { fromMinor, noStripe, stripeError, stripeServer, toMinor } from "@/lib/stripe/server";

export async function POST(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const body = (await request.json().catch(() => null)) as { intentId?: string; amount?: number; currency?: string; rule?: string } | null;
  if (!body?.intentId?.startsWith("pi_") || !(Number(body.amount) > 0) || !body.currency) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const refund = await stripe.refunds.create({ payment_intent: body.intentId, amount: toMinor(Number(body.amount), body.currency), metadata: { rule: String(body.rule ?? "") } });
    return Response.json({ id: refund.id, status: refund.status, amount: fromMinor(refund.amount, body.currency) });
  } catch (error) {
    return stripeError(error);
  }
}
