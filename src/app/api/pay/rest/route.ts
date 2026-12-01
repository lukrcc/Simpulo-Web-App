// The start check's rest (Stripe TEST MODE): charged off-session with the method saved at the deposit. A decline or a needed confirmation
// answers "failed" – the browser then sends the guest a pay link and shows it on Your houses.
import { cleanMetadata, fromMinor, noStripe, stripeServer, toMinor } from "@/lib/stripe/server";

export async function POST(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const body = (await request.json().catch(() => null)) as { customerId?: string; methodId?: string; amount?: number; currency?: string; metadata?: Record<string, unknown> } | null;
  if (!body?.customerId || !body.methodId || !(Number(body.amount) > 0) || !body.currency) return Response.json({ error: "bad_request" }, { status: 400 });
  const currency = body.currency.toLowerCase();
  try {
    const intent = await stripe.paymentIntents.create({
      amount: toMinor(Number(body.amount), currency),
      currency,
      customer: body.customerId,
      payment_method: body.methodId,
      off_session: true,
      confirm: true,
      metadata: cleanMetadata({ kind: "rest", ...body.metadata }),
      transfer_group: body.metadata?.stayId ? `house_${String(body.metadata.stayId)}` : undefined,
    });
    return Response.json({ status: intent.status === "succeeded" || intent.status === "processing" ? "paid" : "failed", intentId: intent.id, amount: fromMinor(intent.amount, currency) });
  } catch (error) {
    const e = error as { code?: string; decline_code?: string; payment_intent?: { id?: string } };
    return Response.json({ status: "failed", error: e.decline_code ?? e.code ?? "declined", intentId: e.payment_intent?.id ?? null }, { status: 200 });
  }
}

