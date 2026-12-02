import Stripe from "stripe";
import { env, stripeConfigured } from "@/lib/env";

let client: Stripe | null = null;

/** The Stripe client. Throws when Stripe is not configured, so demo mode can never call it. */
export function stripe(): Stripe {
  if (!stripeConfigured) throw new Error("Stripe is not configured");
  client ??= new Stripe(env.STRIPE_SECRET_KEY!);
  return client;
}

/** Verify a webhook's signature against the raw request body. Throws if it does not match. */
export function verifyStripeEvent(rawBody: string, signature: string | null, secret: string, sdk: Stripe = stripe()): Stripe.Event {
  if (!signature) throw new Error("Missing Stripe-Signature header");
  return sdk.webhooks.constructEvent(rawBody, signature, secret);
}
