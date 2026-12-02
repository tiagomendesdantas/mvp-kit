import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { beforeEach, describe, expect, it } from "vitest";
import { billingEvents, subscriptions } from "@/db/schema";
import type { Database } from "@/db/types";
import { handleStripeEvent, snapshotFromStripe } from "@/lib/billing/stripe-sync";
import { verifyStripeEvent } from "@/lib/billing/stripe";
import { getSubscription, isActive } from "@/lib/club/membership";
import { addUser, testDb } from "./helpers/db";

const DAY = 86_400;
const START = Math.floor(new Date("2026-12-01T12:00:00Z").getTime() / 1000);

/** The parts of a Stripe subscription this app reads, in the shape of the current API. */
function stripeSub(over: Partial<{ id: string; status: string; start: number; cancel: boolean; userId: string | null }> = {}) {
  const o = { id: "sub_1", status: "active", start: START, cancel: false, userId: null as string | null, ...over };
  return {
    id: o.id,
    object: "subscription",
    customer: "cus_1",
    status: o.status,
    cancel_at_period_end: o.cancel,
    metadata: o.userId ? { userId: o.userId } : {},
    items: { data: [{ id: "si_1", current_period_start: o.start, current_period_end: o.start + 30 * DAY }] },
  } as unknown as Stripe.Subscription;
}

const event = (id: string, type: string, object: unknown) => ({ id, type, data: { object } }) as unknown as Stripe.Event;

let db: Database;
beforeEach(async () => {
  db = await testDb();
});

describe("Stripe subscription state", () => {
  it("reads the billing period from the subscription item", () => {
    const snap = snapshotFromStripe(stripeSub({ userId: "u1" }), "u1");
    expect(snap.currentPeriodStart.toISOString()).toBe("2026-12-01T12:00:00.000Z");
    expect(snap.currentPeriodEnd.toISOString()).toBe("2026-12-31T12:00:00.000Z");
    expect(snap).toMatchObject({ provider: "stripe", providerCustomerId: "cus_1", providerSubscriptionId: "sub_1", status: "active" });
  });

  it("activates the member when checkout completes", async () => {
    const u = await addUser(db);
    const session = { mode: "subscription", subscription: "sub_1", client_reference_id: u.id, metadata: {} };
    const result = await handleStripeEvent(db, event("evt_1", "checkout.session.completed", session), async () => stripeSub());
    expect(result).toBe("applied");
    expect(isActive(await getSubscription(db, u.id), new Date((START + DAY) * 1000))).toBe(true);
  });

  it("does nothing the second time the same event is delivered", async () => {
    const u = await addUser(db);
    const session = { mode: "subscription", subscription: "sub_1", client_reference_id: u.id, metadata: {} };
    await handleStripeEvent(db, event("evt_1", "checkout.session.completed", session), async () => stripeSub());
    // Stripe's state has moved on, but a redelivery of the old event must not be applied again.
    const again = await handleStripeEvent(db, event("evt_1", "checkout.session.completed", session), async () => stripeSub({ status: "canceled" }));
    expect(again).toBe("duplicate");
    expect((await getSubscription(db, u.id))?.status).toBe("active");
    expect(await db.select().from(billingEvents)).toHaveLength(1);
  });

  it("moves to the new period on renewal, using Stripe's current state rather than the event's copy", async () => {
    const u = await addUser(db);
    await handleStripeEvent(db, event("evt_1", "customer.subscription.created", stripeSub({ userId: u.id })), async () => stripeSub({ userId: u.id }));
    // The event carries a stale object; the handler asks Stripe and gets the renewed period.
    const stale = stripeSub({ userId: u.id });
    const renewed = stripeSub({ userId: u.id, start: START + 30 * DAY });
    expect(await handleStripeEvent(db, event("evt_2", "customer.subscription.updated", stale), async () => renewed)).toBe("applied");
    const sub = await getSubscription(db, u.id);
    expect(sub?.currentPeriodStart.toISOString()).toBe("2026-12-31T12:00:00.000Z");
    expect(await db.select().from(subscriptions).where(eq(subscriptions.userId, u.id))).toHaveLength(1);
  });

  it("removes access when the subscription is canceled or payment fails", async () => {
    const u = await addUser(db);
    await handleStripeEvent(db, event("evt_1", "customer.subscription.created", stripeSub({ userId: u.id })), async () => stripeSub({ userId: u.id }));
    const inside = new Date((START + DAY) * 1000);
    await handleStripeEvent(db, event("evt_2", "customer.subscription.updated", stripeSub({ userId: u.id })), async () => stripeSub({ userId: u.id, status: "past_due" }));
    expect(isActive(await getSubscription(db, u.id), inside)).toBe(false);
    await handleStripeEvent(db, event("evt_3", "customer.subscription.deleted", stripeSub({ userId: u.id })), async () => stripeSub({ userId: u.id, status: "canceled" }));
    expect(isActive(await getSubscription(db, u.id), inside)).toBe(false);
  });

  it("finds the member by the stored Stripe id when the event has no user reference", async () => {
    const u = await addUser(db);
    await handleStripeEvent(db, event("evt_1", "customer.subscription.created", stripeSub({ userId: u.id })), async () => stripeSub({ userId: u.id }));
    const bare = stripeSub({ cancel: true });
    expect(await handleStripeEvent(db, event("evt_2", "customer.subscription.updated", bare), async () => bare)).toBe("applied");
    expect((await getSubscription(db, u.id))?.cancelAtPeriodEnd).toBe(true);
  });

  it("ignores events it has no use for, and subscriptions it cannot tie to a member", async () => {
    expect(await handleStripeEvent(db, event("evt_1", "invoice.created", {}), async () => stripeSub())).toBe("ignored");
    expect(await handleStripeEvent(db, event("evt_2", "checkout.session.completed", { mode: "payment" }), async () => stripeSub())).toBe("ignored");
    expect(await handleStripeEvent(db, event("evt_3", "customer.subscription.updated", stripeSub()), async () => stripeSub())).toBe("ignored");
    expect(await db.select().from(subscriptions)).toHaveLength(0);
  });
});

describe("webhook signature", () => {
  const sdk = new Stripe("sk_test_not_a_real_key");
  const secret = "whsec_test_secret";
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "customer.subscription.updated", data: { object: {} } });

  it("accepts a body signed with the webhook secret", () => {
    const header = sdk.webhooks.generateTestHeaderString({ payload, secret });
    expect(verifyStripeEvent(payload, header, secret, sdk).id).toBe("evt_1");
  });

  it("rejects a missing signature, a wrong secret and a tampered body", () => {
    const header = sdk.webhooks.generateTestHeaderString({ payload, secret });
    expect(() => verifyStripeEvent(payload, null, secret, sdk)).toThrow();
    expect(() => verifyStripeEvent(payload, header, "whsec_other", sdk)).toThrow();
    expect(() => verifyStripeEvent(payload.replace("evt_1", "evt_2"), header, secret, sdk)).toThrow();
  });
});
