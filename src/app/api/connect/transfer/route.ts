// A host's transfer for one guest (Stripe TEST MODE, separate charges and transfers): 24 h after move-in, the guest's payment minus the
// service fee, tied to the guest's charge (source_transaction – works while the charge is still pending in the balance).
import { cleanMetadata, fromMinor, noStripe, stripeError, stripeServer, toMinor } from "@/lib/stripe/server";

export async function POST(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const body = (await request.json().catch(() => null)) as { accountId?: string; intentId?: string; amount?: number; currency?: string; metadata?: Record<string, unknown> } | null;
  if (!body?.accountId?.startsWith("acct_") || !(Number(body.amount) > 0) || !body.currency) return Response.json({ error: "bad_request" }, { status: 400 });
  const currency = body.currency.toLowerCase();
  try {
    const intent = body.intentId?.startsWith("pi_") ? await stripe.paymentIntents.retrieve(body.intentId) : null;
    const charge = typeof intent?.latest_charge === "string" ? intent.latest_charge : intent?.latest_charge?.id;
    const transfer = await stripe.transfers.create({
      amount: toMinor(Number(body.amount), currency),
      currency,
      destination: body.accountId,
      source_transaction: charge ?? undefined,
      transfer_group: body.metadata?.stayId ? `house_${String(body.metadata.stayId)}` : undefined,
      metadata: cleanMetadata(body.metadata),
    });
    return Response.json({ id: transfer.id, amount: fromMinor(transfer.amount, currency) });
  } catch (error) {
    return stripeError(error);
  }
}
