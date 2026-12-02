import { db } from "@/db";
import { stripe, verifyStripeEvent } from "@/lib/billing/stripe";
import { handleStripeEvent } from "@/lib/billing/stripe-sync";
import { env, stripeConfigured } from "@/lib/env";

export async function POST(request: Request) {
  if (!stripeConfigured) return new Response("Stripe is not configured", { status: 404 });
  // The signature is computed over the exact bytes Stripe sent, so read the body as text.
  const body = await request.text();
  let event;
  try {
    event = verifyStripeEvent(body, request.headers.get("stripe-signature"), env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  const result = await handleStripeEvent(db, event, (id) => stripe().subscriptions.retrieve(id));
  return Response.json({ received: true, result });
}
