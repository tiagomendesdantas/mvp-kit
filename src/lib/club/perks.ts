import { and, asc, count, eq, gt } from "drizzle-orm";
import { partners, perks, pinAttempts, redemptions, subscriptions, type Redemption } from "@/db/schema";
import type { Database } from "@/db/types";
import { getSubscription, isActive } from "./membership";
import { verifyPin } from "./pins";

export const MAX_FAILED_PINS = 5;
export const PIN_LOCK_MINUTES = 15;

export type PerkForMember = {
  id: string;
  title: string;
  description: string;
  partnerId: string;
  partnerName: string;
  partnerCategory: string;
  monthlyLimit: number | null;
  used: number;
  /** Null when the perk has no limit. */
  remaining: number | null;
};

/** Active perks with this member's use in the current billing period. */
export async function listPerksForMember(db: Database, userId: string, now: Date): Promise<PerkForMember[]> {
  const sub = await getSubscription(db, userId);
  const rows = await db
    .select({
      id: perks.id,
      title: perks.title,
      description: perks.description,
      monthlyLimit: perks.monthlyLimit,
      partnerId: partners.id,
      partnerName: partners.name,
      partnerCategory: partners.category,
    })
    .from(perks)
    .innerJoin(partners, eq(perks.partnerId, partners.id))
    .where(and(eq(perks.active, true), eq(partners.active, true)))
    .orderBy(asc(perks.sort), asc(perks.title));

  const usedByPerk = new Map<string, number>();
  if (isActive(sub, now)) {
    const used = await db
      .select({ perkId: redemptions.perkId, n: count() })
      .from(redemptions)
      .where(and(eq(redemptions.userId, userId), eq(redemptions.periodStart, sub.currentPeriodStart)))
      .groupBy(redemptions.perkId);
    for (const u of used) usedByPerk.set(u.perkId, u.n);
  }
  return rows.map((r) => {
    const used = usedByPerk.get(r.id) ?? 0;
    return { ...r, used, remaining: r.monthlyLimit == null ? null : Math.max(0, r.monthlyLimit - used) };
  });
}

export type RedeemResult =
  | { ok: true; redemption: Redemption; remaining: number | null }
  | { ok: false; reason: "not_member" | "perk_unavailable" | "limit_reached" | "locked" }
  | { ok: false; reason: "wrong_pin"; attemptsLeft: number };

/**
 * Redeem a perk in front of staff. Everything is checked and written in one transaction
 * that first locks the member's subscription row, so two taps at the same instant are
 * handled one after the other and cannot both pass a limit.
 */
export async function redeemPerk(
  db: Database,
  input: { userId: string; perkId: string; pin: string; now: Date },
): Promise<RedeemResult> {
  const { userId, perkId, pin, now } = input;
  return db.transaction(async (tx): Promise<RedeemResult> => {
    const [sub] = await tx.select().from(subscriptions).where(eq(subscriptions.userId, userId)).for("update");
    if (!isActive(sub, now)) return { ok: false, reason: "not_member" };

    const [row] = await tx
      .select({ perk: perks, partner: partners })
      .from(perks)
      .innerJoin(partners, eq(perks.partnerId, partners.id))
      .where(eq(perks.id, perkId));
    if (!row || !row.perk.active || !row.partner.active) return { ok: false, reason: "perk_unavailable" };

    const [{ used }] = await tx
      .select({ used: count() })
      .from(redemptions)
      .where(
        and(
          eq(redemptions.userId, userId),
          eq(redemptions.perkId, perkId),
          eq(redemptions.periodStart, sub.currentPeriodStart),
        ),
      );
    const limit = row.perk.monthlyLimit;
    if (limit != null && used >= limit) return { ok: false, reason: "limit_reached" };

    const windowStart = new Date(now.getTime() - PIN_LOCK_MINUTES * 60_000);
    const [{ failures }] = await tx
      .select({ failures: count() })
      .from(pinAttempts)
      .where(
        and(
          eq(pinAttempts.userId, userId),
          eq(pinAttempts.partnerId, row.partner.id),
          eq(pinAttempts.ok, false),
          gt(pinAttempts.at, windowStart),
        ),
      );
    if (failures >= MAX_FAILED_PINS) return { ok: false, reason: "locked" };

    const pinOk = await verifyPin(pin, row.partner.pinHash);
    // Recorded whether right or wrong; returning (not throwing) keeps a wrong attempt on file.
    await tx.insert(pinAttempts).values({ userId, partnerId: row.partner.id, ok: pinOk, at: now });
    if (!pinOk) return { ok: false, reason: "wrong_pin", attemptsLeft: MAX_FAILED_PINS - failures - 1 };

    const [redemption] = await tx
      .insert(redemptions)
      .values({ userId, perkId, periodStart: sub.currentPeriodStart, redeemedAt: now })
      .returning();
    return { ok: true, redemption, remaining: limit == null ? null : limit - used - 1 };
  });
}
