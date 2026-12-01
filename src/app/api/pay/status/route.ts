// Is Stripe's test mode on? (Both test keys set – the publishable one is checked by the browser.) Never says which key.
import { connection } from "next/server";
import { stripeServer } from "@/lib/stripe/server";

export async function GET() {
  // At request time, not at build: the keys are the server's.
  await connection();
  return Response.json({ stripe: stripeServer() !== null });
}
