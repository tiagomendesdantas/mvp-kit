import { addMonths } from "./dates";
import { applySubscriptionSnapshot, getSubscription } from "./membership";
import type { Database } from "@/db/types";

/**
 * Demo billing: a stand-in provider for when no Stripe keys are configured. It moves the
 * same subscription state that Stripe's webhooks move, so the rest of the app cannot tell
 * the difference. No money is involved.
 */
export async function startDemoSubscription(db: Database, userId: string, now: Date): Promise<void> {
  await applySubscriptionSnapshot(db, {
    userId,
    provider: "demo",
    providerCustomerId: `demo_cus_${userId}`,
    providerSubscriptionId: `demo_sub_${userId}`,
    status: "active",
    currentPeriodStart: now,
    currentPeriodEnd: addMonths(now, 1),
    cancelAtPeriodEnd: false,
  });
}

/** What a renewal does: the next period starts where the current one ends. */
export async function renewDemoSubscription(db: Database, userId: string): Promise<boolean> {
  const sub = await getSubscription(db, userId);
  if (!sub || sub.provider !== "demo") return false;
  await applySubscriptionSnapshot(db, {
    userId,
    provider: "demo",
    providerCustomerId: sub.providerCustomerId,
    providerSubscriptionId: sub.providerSubscriptionId,
    status: "active",
    currentPeriodStart: sub.currentPeriodEnd,
    currentPeriodEnd: addMonths(sub.currentPeriodEnd, 1),
    cancelAtPeriodEnd: false,
  });
  return true;
}

export async function cancelDemoSubscription(db: Database, userId: string): Promise<boolean> {
  const sub = await getSubscription(db, userId);
  if (!sub || sub.provider !== "demo") return false;
  await applySubscriptionSnapshot(db, { ...sub, provider: "demo", status: "canceled", cancelAtPeriodEnd: false });
  return true;
}
