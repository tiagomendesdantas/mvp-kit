import { count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { pinAttempts, redemptions, subscriptions } from "@/db/schema";
import type { Database } from "@/db/types";
import { addMonths } from "@/lib/club/dates";
import { cancelDemoSubscription, renewDemoSubscription, startDemoSubscription } from "@/lib/club/demo-billing";
import { applySubscriptionSnapshot, claimBillingEvent, getSubscription, isActive } from "@/lib/club/membership";
import { listPerksForMember, MAX_FAILED_PINS, PIN_LOCK_MINUTES, redeemPerk } from "@/lib/club/perks";
import { isValidPin } from "@/lib/club/pins";
import { addPartner, addPerk, addUser, testDb } from "./helpers/db";

const T0 = new Date("2026-12-01T12:00:00Z");
const minutes = (m: number) => new Date(T0.getTime() + m * 60_000);

let db: Database;
beforeEach(async () => {
  db = await testDb();
});

describe("dates", () => {
  it("adds a month and clamps to the month's last day", () => {
    expect(addMonths(new Date("2026-12-01T12:00:00Z"), 1).toISOString()).toBe("2027-01-01T12:00:00.000Z");
    expect(addMonths(new Date("2027-01-31T08:00:00Z"), 1).toISOString()).toBe("2027-02-28T08:00:00.000Z");
    expect(addMonths(new Date("2028-01-31T08:00:00Z"), 1).toISOString()).toBe("2028-02-29T08:00:00.000Z");
  });
});

describe("membership", () => {
  it("is inactive without a subscription, active inside the paid period, inactive after it", async () => {
    const u = await addUser(db);
    expect(isActive(await getSubscription(db, u.id), T0)).toBe(false);
    await startDemoSubscription(db, u.id, T0);
    const sub = await getSubscription(db, u.id);
    expect(isActive(sub, minutes(1))).toBe(true);
    expect(isActive(sub, addMonths(T0, 1))).toBe(false); // the period end itself is already outside
  });

  it("gives no access for canceled or past-due subscriptions, even inside the period", async () => {
    const u = await addUser(db);
    await startDemoSubscription(db, u.id, T0);
    await cancelDemoSubscription(db, u.id);
    expect(isActive(await getSubscription(db, u.id), minutes(1))).toBe(false);
    await applySubscriptionSnapshot(db, {
      userId: u.id, provider: "stripe", status: "past_due",
      currentPeriodStart: T0, currentPeriodEnd: addMonths(T0, 1), cancelAtPeriodEnd: false,
    });
    expect(isActive(await getSubscription(db, u.id), minutes(1))).toBe(false);
  });

  it("keeps one row per member however many snapshots arrive", async () => {
    const u = await addUser(db);
    const snap = {
      userId: u.id, provider: "stripe" as const, providerCustomerId: "cus_1", providerSubscriptionId: "sub_1",
      status: "active", currentPeriodStart: T0, currentPeriodEnd: addMonths(T0, 1), cancelAtPeriodEnd: false,
    };
    await applySubscriptionSnapshot(db, snap);
    await applySubscriptionSnapshot(db, snap);
    await applySubscriptionSnapshot(db, { ...snap, cancelAtPeriodEnd: true });
    const rows = await db.select().from(subscriptions).where(eq(subscriptions.userId, u.id));
    expect(rows).toHaveLength(1);
    expect(rows[0].cancelAtPeriodEnd).toBe(true);
    expect(rows[0].providerSubscriptionId).toBe("sub_1");
  });

  it("claims a billing event once", async () => {
    expect(await claimBillingEvent(db, "evt_1", "invoice.paid")).toBe(true);
    expect(await claimBillingEvent(db, "evt_1", "invoice.paid")).toBe(false);
    expect(await claimBillingEvent(db, "evt_2", "invoice.paid")).toBe(true);
  });
});

describe("redeeming a perk", () => {
  async function setup(limit: number | null = 2) {
    const user = await addUser(db);
    const partner = await addPartner(db, "4821");
    const perk = await addPerk(db, partner.id, { monthlyLimit: limit });
    await startDemoSubscription(db, user.id, T0);
    return { user, partner, perk };
  }
  const redeem = (userId: string, perkId: string, pin = "4821", now = minutes(5)) =>
    redeemPerk(db, { userId, perkId, pin, now });

  it("records the redemption and reports what is left", async () => {
    const { user, perk } = await setup(2);
    const first = await redeem(user.id, perk.id);
    expect(first).toMatchObject({ ok: true, remaining: 1 });
    const listed = await listPerksForMember(db, user.id, minutes(6));
    expect(listed).toHaveLength(1);
    expect(listed[0]).toMatchObject({ used: 1, remaining: 1, partnerName: "Corner Coffee", monthlyLimit: 2 });
  });

  it("stops at the monthly limit", async () => {
    const { user, perk } = await setup(2);
    await redeem(user.id, perk.id);
    await redeem(user.id, perk.id);
    expect(await redeem(user.id, perk.id)).toEqual({ ok: false, reason: "limit_reached" });
    expect((await listPerksForMember(db, user.id, minutes(6)))[0].remaining).toBe(0);
  });

  it("starts a fresh count on renewal and keeps the history", async () => {
    const { user, perk } = await setup(1);
    expect((await redeem(user.id, perk.id)).ok).toBe(true);
    expect((await redeem(user.id, perk.id)).ok).toBe(false);
    await renewDemoSubscription(db, user.id);
    const afterRenewal = new Date(addMonths(T0, 1).getTime() + 60_000);
    expect((await listPerksForMember(db, user.id, afterRenewal))[0]).toMatchObject({ used: 0, remaining: 1 });
    expect((await redeem(user.id, perk.id, "4821", afterRenewal)).ok).toBe(true);
    const [{ n }] = await db.select({ n: count() }).from(redemptions).where(eq(redemptions.userId, user.id));
    expect(n).toBe(2); // last period's redemption is still on file
  });

  it("lets only one of two simultaneous taps through a limit of one", async () => {
    const { user, perk } = await setup(1);
    const results = await Promise.all([redeem(user.id, perk.id), redeem(user.id, perk.id)]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, reason: "limit_reached" });
  });

  it("has no ceiling when the perk has no limit", async () => {
    const { user, perk } = await setup(null);
    for (let i = 0; i < 4; i++) expect(await redeem(user.id, perk.id)).toMatchObject({ ok: true, remaining: null });
  });

  it("refuses someone without an active subscription", async () => {
    const { perk } = await setup();
    const stranger = await addUser(db);
    expect(await redeem(stranger.id, perk.id)).toEqual({ ok: false, reason: "not_member" });
    const lapsed = await addUser(db);
    await startDemoSubscription(db, lapsed.id, T0);
    expect(await redeem(lapsed.id, perk.id, "4821", addMonths(T0, 2))).toEqual({ ok: false, reason: "not_member" });
  });

  it("refuses a perk or partner that was switched off, and an unknown perk", async () => {
    const { user, partner } = await setup();
    const off = await addPerk(db, partner.id, { title: "Old perk", active: false });
    expect(await redeem(user.id, off.id)).toEqual({ ok: false, reason: "perk_unavailable" });
    const closed = await addPartner(db, "1111", { name: "Closed Bakery", active: false });
    const theirs = await addPerk(db, closed.id);
    expect(await redeem(user.id, theirs.id, "1111")).toEqual({ ok: false, reason: "perk_unavailable" });
    expect(await redeem(user.id, "00000000-0000-0000-0000-000000000000")).toEqual({ ok: false, reason: "perk_unavailable" });
    expect((await listPerksForMember(db, user.id, minutes(6))).map((p) => p.title)).toEqual(["Free flat white"]);
  });

  it("rejects a wrong PIN, records the attempt and does not use up the perk", async () => {
    const { user, perk } = await setup(1);
    expect(await redeem(user.id, perk.id, "0000")).toEqual({ ok: false, reason: "wrong_pin", attemptsLeft: MAX_FAILED_PINS - 1 });
    expect(await redeem(user.id, perk.id, "48")).toMatchObject({ ok: false, reason: "wrong_pin" });
    const attempts = await db.select().from(pinAttempts).where(eq(pinAttempts.userId, user.id));
    expect(attempts.map((a) => a.ok)).toEqual([false, false]);
    expect((await redeem(user.id, perk.id)).ok).toBe(true);
  });

  it("locks the partner for that member after five wrong PINs, then opens again", async () => {
    const { user, perk } = await setup(5);
    for (let i = 0; i < MAX_FAILED_PINS; i++) await redeem(user.id, perk.id, "0000", minutes(i));
    expect(await redeem(user.id, perk.id, "4821", minutes(6))).toEqual({ ok: false, reason: "locked" });
    const [{ n }] = await db.select({ n: count() }).from(redemptions);
    expect(n).toBe(0);
    const later = minutes(MAX_FAILED_PINS + PIN_LOCK_MINUTES + 1);
    expect((await redeem(user.id, perk.id, "4821", later)).ok).toBe(true);
  });

  it("keeps each member's count separate", async () => {
    const { user, perk } = await setup(1);
    const other = await addUser(db);
    await startDemoSubscription(db, other.id, T0);
    expect((await redeem(user.id, perk.id)).ok).toBe(true);
    expect((await redeem(other.id, perk.id)).ok).toBe(true);
    expect((await redeem(other.id, perk.id)).ok).toBe(false);
  });
});

describe("pins", () => {
  it("accepts 4 to 6 digits only", () => {
    expect(["4821", "482100"].every(isValidPin)).toBe(true);
    expect(["482", "4821000", "48a1", "", " 4821"].some(isValidPin)).toBe(false);
  });
});
