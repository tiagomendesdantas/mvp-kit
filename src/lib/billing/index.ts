import "server-only";

import { db } from "@/db";
import { applySubscriptionSnapshot, getSubscription } from "@/lib/club/membership";
import { billingMode, env } from "@/lib/env";
import { stripe } from "./stripe";
import { snapshotFromStripe } from "./stripe-sync";

type Payer = { id: string; email: string };

/** Where to send a member who wants to subscribe. */
export async function checkoutUrl(user: Payer): Promise<string> {
  if (billingMode === "demo") return "/join/demo";
  const existing = await getSubscription(db, user.id);
  const customer = existing?.provider === "stripe" ? existing.providerCustomerId : null;
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price: env.STRIPE_PRICE_ID!, quantity: 1 }],
    client_reference_id: user.id,
    ...(customer ? { customer } : { customer_email: user.email }),
    // Copied onto the subscription so every later webhook can be tied to the member.
    subscription_data: { metadata: { userId: user.id } },
    metadata: { userId: user.id },
    success_url: `${env.APP_URL}/app?joined=1&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${env.APP_URL}/join`,
  });
  if (!session.url) throw new Error("Stripe did not return a checkout address");
  return session.url;
}

/** Where a member manages or cancels the subscription. */
export async function portalUrl(user: Payer): Promise<string> {
  if (billingMode === "demo") return "/app/account";
  const sub = await getSubscription(db, user.id);
  if (!sub?.providerCustomerId) return "/join";
  const session = await stripe().billingPortal.sessions.create({
    customer: sub.providerCustomerId,
    return_url: `${env.APP_URL}/app/account`,
  });
  return session.url;
}

/**
 * Called when the member lands back from Stripe Checkout: read the session and apply the
 * subscription right away instead of waiting for the webhook, which may arrive a moment later.
 */
export async function confirmCheckout(user: Payer, sessionId: string): Promise<void> {
  if (billingMode !== "stripe") return;
  const session = await stripe().checkout.sessions.retrieve(sessionId);
  if (session.client_reference_id !== user.id || session.mode !== "subscription" || !session.subscription) return;
  const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
  const subscription = await stripe().subscriptions.retrieve(id);
  await applySubscriptionSnapshot(db, snapshotFromStripe(subscription, user.id));
}
