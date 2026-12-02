import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { subscriptions } from "@/db/schema";
import type { Database } from "@/db/types";
import { applySubscriptionSnapshot, claimBillingEvent, type SubscriptionSnapshot } from "@/lib/club/membership";

/** Stripe events that can change a member's access. Everything else is acknowledged and ignored. */
const SUBSCRIPTION_EVENTS = new Set([
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
]);

const idOf = (v: string | { id: string } | null | undefined): string | null =>
  v == null ? null : typeof v === "string" ? v : v.id;

/**
 * Turn a Stripe subscription into the local snapshot. In current Stripe API versions the
 * billing period lives on the subscription item, not on the subscription.
 */
export function snapshotFromStripe(sub: Stripe.Subscription, userId: string): SubscriptionSnapshot {
  const item = sub.items.data[0];
  if (!item) throw new Error(`Stripe subscription ${sub.id} has no items`);
  return {
    userId,
    provider: "stripe",
    providerCustomerId: idOf(sub.customer),
    providerSubscriptionId: sub.id,
    status: sub.status,
    currentPeriodStart: new Date(item.current_period_start * 1000),
    currentPeriodEnd: new Date(item.current_period_end * 1000),
    cancelAtPeriodEnd: sub.cancel_at_period_end,
  };
}

export type RetrieveSubscription = (id: string) => Promise<Stripe.Subscription>;
export type HandledAs = "applied" | "ignored" | "duplicate";

/**
 * Handle one verified Stripe event.
 *
 * The event is treated as a signal that something changed: the subscription is read again
 * from Stripe and the local row is set to that current state. Events that arrive late, twice
 * or out of order therefore all converge on the same result.
 */
export async function handleStripeEvent(
  db: Database,
  event: Stripe.Event,
  retrieve: RetrieveSubscription,
): Promise<HandledAs> {
  let subscriptionId: string | null = null;
  let userId: string | null = null;

  if (event.type === "checkout.session.completed") {
    const session = event.data.object;
    if (session.mode !== "subscription") return "ignored";
    subscriptionId = idOf(session.subscription);
    userId = session.client_reference_id ?? session.metadata?.userId ?? null;
  } else if (SUBSCRIPTION_EVENTS.has(event.type)) {
    const sub = event.data.object as Stripe.Subscription;
    subscriptionId = sub.id;
    userId = sub.metadata?.userId ?? null;
  } else {
    return "ignored";
  }
  if (!subscriptionId) return "ignored";

  const current = await retrieve(subscriptionId);
  userId = userId ?? current.metadata?.userId ?? null;
  if (!userId) {
    // Last resort: a subscription we already know by its Stripe id.
    const [known] = await db
      .select({ userId: subscriptions.userId })
      .from(subscriptions)
      .where(eq(subscriptions.providerSubscriptionId, subscriptionId));
    userId = known?.userId ?? null;
  }
  if (!userId) return "ignored";

  const snapshot = snapshotFromStripe(current, userId);
  // Claim and apply together: if applying fails, the claim is rolled back and Stripe's retry works.
  return db.transaction(async (tx) => {
    if (!(await claimBillingEvent(tx, event.id, event.type))) return "duplicate";
    await applySubscriptionSnapshot(tx, snapshot);
    return "applied";
  });
}
