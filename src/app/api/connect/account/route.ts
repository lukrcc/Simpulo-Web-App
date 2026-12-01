// Host payouts (Stripe Connect Express, TEST MODE): POST creates the host's account (once) and an onboarding link; GET reads its status.
import { noStripe, stripeError, stripeServer } from "@/lib/stripe/server";

export async function POST(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const body = (await request.json().catch(() => null)) as { userId?: string; accountId?: string; returnUrl?: string; email?: string } | null;
  if (!body?.userId || !body.returnUrl) return Response.json({ error: "bad_request" }, { status: 400 });
  const origin = new URL(request.url).origin;
  const back = new URL(body.returnUrl, origin);
  if (back.origin !== origin) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const accountId =
      body.accountId?.startsWith("acct_")
        ? body.accountId
        : (await stripe.accounts.create({ type: "express", email: body.email || undefined, capabilities: { transfers: { requested: true } }, metadata: { userId: body.userId } })).id;
    const link = await stripe.accountLinks.create({ account: accountId, type: "account_onboarding", return_url: back.toString(), refresh_url: back.toString() });
    return Response.json({ accountId, url: link.url });
  } catch (error) {
    return stripeError(error);
  }
}

export async function GET(request: Request) {
  const stripe = stripeServer();
  if (!stripe) return noStripe();
  const id = new URL(request.url).searchParams.get("id");
  if (!id?.startsWith("acct_")) return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const account = await stripe.accounts.retrieve(id);
    const bank = account.external_accounts?.data[0];
    const status = account.payouts_enabled && account.charges_enabled ? "active" : (account.requirements?.currently_due?.length ?? 0) > 0 && account.details_submitted ? "action_required" : account.details_submitted ? "pending" : "none";
    return Response.json({ status, last4: bank && "last4" in bank ? bank.last4 : undefined });
  } catch (error) {
    return stripeError(error);
  }
}
