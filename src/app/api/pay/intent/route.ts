// The deposit's PaymentIntent on the platform (Stripe TEST MODE, CLAUDE.md "Bezahlen im Stripe-Testmodus"): saved for later charges
// (setup_future_usage off_session – the rest at the start check), with the House, room and stay as metadata. GET reads an intent back
// (status, the method and whether it can be charged again).
import { NON_REUSABLE_METHODS } from "@/config/checkout";
import { checkoutQuote } from "@/lib/checkout";
import { getHouses, getJoinRequests } from "@/lib/data";
import { roomPriceFor } from "@/lib/houses/pricing";
import { roomsOf } from "@/lib/houses/rules";
import { cleanMetadata, fromMinor, noStripe, stripeError, stripeServer, toMinor } from "@/lib/stripe/server";

interface Body {
  stayId: string;
  userId: string;
  amount: number;
  currency: string;
  /** "deposit" (saved for later charges) or "rest" (the start check's rest by link, when the saved method failed) */
  kind?: "deposit" | "rest";
  email?: string;
  metadata?: Record<string, unknown>;
}

export async function POST(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body?.stayId || !body.userId || !(body.amount > 0) || !body.currency) return Response.json({ error: "bad_request" }, { status: 400 });
  // The amount from the House's data when the server knows the House (a House made in this browser's mock only exists there – then the
  // browser's amount; TODO(backend): always from Firestore).
  const kind = body.kind === "rest" ? "rest" : "deposit";
  const house = getHouses().find((s) => s.id === body.stayId);
  // Price per room by tier: the payer's room (from the server's rooms and the default factors) – the share follows their room.
  const today = new Date().toISOString().slice(0, 10);
  const roomShare = house ? roomPriceFor(house, roomsOf(house, getJoinRequests()), body.userId) : undefined;
  const room = roomShare && { label: roomShare.room.label, tier: roomShare.room.tier ?? "standard", factor: roomShare.factor, share: roomShare.share, cap: roomShare.cap, estimate: roomShare.estimate };
  const amount = house && kind === "deposit" ? checkoutQuote(house, null, today, room && (house.roomPlan?.length || house.rooms?.some((r) => r.tier)) ? room : undefined).deposit : body.amount;
  const currency = (house?.currency ?? body.currency).toLowerCase();
  try {
    const customer = await stripe.customers.create({ email: body.email || undefined, metadata: { userId: body.userId } });
    const intent = await stripe.paymentIntents.create({
      amount: toMinor(amount, currency),
      currency,
      customer: customer.id,
      ...(kind === "deposit" && { setup_future_usage: "off_session" as const }),
      automatic_payment_methods: { enabled: true },
      metadata: cleanMetadata({ kind, stayId: body.stayId, userId: body.userId, ...body.metadata }),
      transfer_group: `house_${body.stayId}`,
    });
    return Response.json({ clientSecret: intent.client_secret, intentId: intent.id, customerId: customer.id, amount: fromMinor(intent.amount, currency) });
  } catch (error) {
    return stripeError(error);
  }
}

export async function GET(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const id = new URL(request.url).searchParams.get("id");
  if (!id?.startsWith("pi_")) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const intent = await stripe.paymentIntents.retrieve(id, { expand: ["payment_method"] });
    const pm = typeof intent.payment_method === "object" ? intent.payment_method : null;
    const kind = pm?.type ?? "card";
    const card = pm?.card;
    const sepa = pm?.sepa_debit;
    return Response.json({
      status: intent.status,
      amount: fromMinor(intent.amount, intent.currency),
      customerId: typeof intent.customer === "string" ? intent.customer : (intent.customer?.id ?? null),
      methodId: pm?.id ?? null,
      method: { kind, brand: card?.brand ?? (kind === "sepa_debit" ? "SEPA" : kind), last4: card?.last4 ?? sepa?.last4 ?? "" },
      reusable: Boolean(pm) && intent.setup_future_usage === "off_session" && !(NON_REUSABLE_METHODS as readonly string[]).includes(kind),
      metadata: intent.metadata,
    });
  } catch (error) {
    return stripeError(error);
  }
}
