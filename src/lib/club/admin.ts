import { and, asc, count, desc, eq, gt, gte, sql } from "drizzle-orm";
import { partners, perks, redemptions, subscriptions, users } from "@/db/schema";
import type { Database } from "@/db/types";

const DAY = 86_400_000;

export type Overview = {
  members: number;
  activeMembers: number;
  joinedLast7Days: number;
  redemptionsLast30Days: number;
  /** Oldest first, one entry per week, including weeks with no sign-ups. */
  signupsByWeek: { weekStart: string; n: number }[];
  /** Most used first. */
  redemptionsByPerk: { title: string; partner: string; n: number }[];
};

/** Monday 00:00 UTC of the week containing `d`. */
function weekStart(d: Date): Date {
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day;
}

export async function overview(db: Database, now: Date, weeks = 8): Promise<Overview> {
  const [{ members }] = await db.select({ members: count() }).from(users).where(eq(users.role, "member"));
  const [{ activeMembers }] = await db
    .select({ activeMembers: count() })
    .from(subscriptions)
    .where(and(sql`${subscriptions.status} in ('active', 'trialing')`, gt(subscriptions.currentPeriodEnd, now)));
  const [{ joinedLast7Days }] = await db
    .select({ joinedLast7Days: count() })
    .from(users)
    .where(and(eq(users.role, "member"), gte(users.createdAt, new Date(now.getTime() - 7 * DAY))));
  const since30 = new Date(now.getTime() - 30 * DAY);
  const [{ redemptionsLast30Days }] = await db
    .select({ redemptionsLast30Days: count() })
    .from(redemptions)
    .where(gte(redemptions.redeemedAt, since30));

  const firstWeek = new Date(weekStart(now).getTime() - (weeks - 1) * 7 * DAY);
  const joined = await db
    .select({ createdAt: users.createdAt })
    .from(users)
    .where(and(eq(users.role, "member"), gte(users.createdAt, firstWeek)));
  const signupsByWeek = Array.from({ length: weeks }, (_, i) => {
    const start = new Date(firstWeek.getTime() + i * 7 * DAY);
    const end = start.getTime() + 7 * DAY;
    return {
      weekStart: start.toISOString(),
      n: joined.filter((j) => j.createdAt.getTime() >= start.getTime() && j.createdAt.getTime() < end).length,
    };
  });

  const redemptionsByPerk = await db
    .select({ title: perks.title, partner: partners.name, n: count() })
    .from(redemptions)
    .innerJoin(perks, eq(redemptions.perkId, perks.id))
    .innerJoin(partners, eq(perks.partnerId, partners.id))
    .where(gte(redemptions.redeemedAt, since30))
    .groupBy(perks.id, perks.title, partners.name)
    .orderBy(desc(count()), asc(perks.title))
    .limit(8);

  return { members, activeMembers, joinedLast7Days, redemptionsLast30Days, signupsByWeek, redemptionsByPerk };
}

export type MemberRow = {
  id: string;
  name: string;
  email: string;
  memberNo: number | null;
  joinedAt: Date;
  provider: string | null;
  status: string | null;
  periodEnd: Date | null;
  cancelAtPeriodEnd: boolean | null;
  active: boolean;
  redemptionsThisPeriod: number;
};

export async function listMembers(db: Database, now: Date): Promise<MemberRow[]> {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      memberNo: users.memberNo,
      joinedAt: users.createdAt,
      provider: subscriptions.provider,
      status: subscriptions.status,
      periodStart: subscriptions.currentPeriodStart,
      periodEnd: subscriptions.currentPeriodEnd,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
    })
    .from(users)
    .leftJoin(subscriptions, eq(subscriptions.userId, users.id))
    .where(eq(users.role, "member"))
    .orderBy(desc(users.createdAt))
    .limit(500);

  const used = await db
    .select({ userId: redemptions.userId, periodStart: redemptions.periodStart, n: count() })
    .from(redemptions)
    .groupBy(redemptions.userId, redemptions.periodStart);
  const usedKey = new Map(used.map((u) => [`${u.userId}:${u.periodStart.getTime()}`, u.n]));

  return rows.map(({ periodStart, ...r }) => ({
    ...r,
    active: !!r.status && ["active", "trialing"].includes(r.status) && !!r.periodEnd && r.periodEnd.getTime() > now.getTime(),
    redemptionsThisPeriod: periodStart ? (usedKey.get(`${r.id}:${periodStart.getTime()}`) ?? 0) : 0,
  }));
}

export async function listPartnersWithPerks(db: Database) {
  const allPartners = await db.select().from(partners).orderBy(asc(partners.name));
  const allPerks = await db.select().from(perks).orderBy(asc(perks.sort), asc(perks.title));
  // The PIN hash never leaves this function.
  return allPartners.map((p) => ({
    id: p.id,
    name: p.name,
    category: p.category,
    active: p.active,
    perks: allPerks.filter((k) => k.partnerId === p.id),
  }));
}

export async function recentRedemptions(db: Database, limit = 100) {
  return db
    .select({
      id: redemptions.id,
      at: redemptions.redeemedAt,
      member: users.name,
      memberNo: users.memberNo,
      perk: perks.title,
      partner: partners.name,
    })
    .from(redemptions)
    .innerJoin(users, eq(redemptions.userId, users.id))
    .innerJoin(perks, eq(redemptions.perkId, perks.id))
    .innerJoin(partners, eq(perks.partnerId, partners.id))
    .orderBy(desc(redemptions.redeemedAt))
    .limit(limit);
}
