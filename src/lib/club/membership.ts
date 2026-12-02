import { eq, sql } from "drizzle-orm";
import { billingEvents, subscriptions, type Subscription } from "@/db/schema";
import type { Database } from "@/db/types";

/** Provider statuses that give access. Everything else (past_due, canceled, ...) does not. */
const ACCESS_STATUSES = new Set(["active", "trialing"]);

export function isActive(sub: Subscription | null | undefined, now: Date): sub is Subscription {
  return !!sub && ACCESS_STATUSES.has(sub.status) && now.getTime() < sub.currentPeriodEnd.getTime();
}

export async function getSubscription(db: Database, userId: string): Promise<Subscription | null> {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId));
  return sub ?? null;
}

/** What a billing provider says about one member's subscription right now. */
export type SubscriptionSnapshot = {
  userId: string;
  provider: "stripe" | "demo";
  providerCustomerId?: string | null;
  providerSubscriptionId?: string | null;
  status: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
};

/** Make the local row match the provider. Safe to apply the same snapshot twice. */
export async function applySubscriptionSnapshot(db: Database, snap: SubscriptionSnapshot): Promise<void> {
  const values = {
    userId: snap.userId,
    provider: snap.provider,
    providerCustomerId: snap.providerCustomerId ?? null,
    providerSubscriptionId: snap.providerSubscriptionId ?? null,
    status: snap.status,
    currentPeriodStart: snap.currentPeriodStart,
    currentPeriodEnd: snap.currentPeriodEnd,
    cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
    updatedAt: sql`now()`,
  };
  await db
    .insert(subscriptions)
    .values(values)
    .onConflictDoUpdate({ target: subscriptions.userId, set: values });
}

/**
 * Record a provider event id. Returns false when it was already recorded, which means the
 * event has been handled and must not be handled again.
 */
export async function claimBillingEvent(db: Database, id: string, type: string): Promise<boolean> {
  const inserted = await db
    .insert(billingEvents)
    .values({ id, type })
    .onConflictDoNothing({ target: billingEvents.id })
    .returning({ id: billingEvents.id });
  return inserted.length === 1;
}
