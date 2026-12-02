/**
 * Invented members for the public demo and the screenshots, so the admin pages are not empty.
 * Each gets a demo membership started on their join date and a few redemptions inside the
 * current period, never above a perk's limit. Safe to run again.  npm run db:demo
 */
import { and, count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import type { Database } from "../src/db/types";
import { renewDemoSubscription, startDemoSubscription } from "../src/lib/club/demo-billing";
import { getSubscription } from "../src/lib/club/membership";

const NAMES = [
  "Amara Okafor", "Bruno Teixeira", "Chloe Bennett", "Dmitri Volkov", "Elena Ruiz", "Farah Siddiqui", "George Whitlock",
  "Hana Kobayashi", "Isaac Mensah", "Julia Nowak", "Kofi Asante", "Lena Fischer", "Mateus Lima", "Nora Lindqvist",
  "Owen Gallagher", "Priya Raman", "Rafael Duarte", "Sofia Marino",
];
const DAY = 86_400_000;

// Small deterministic generator, so the demo looks the same every time it is rebuilt.
let seed = 20261201;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

async function main() {
  const url = process.env.DATABASE_URL ?? "postgres://kit:kit@localhost:54329/kit";
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(sql, { schema }) as unknown as Database;
  const now = new Date();
  const perks = await db.select().from(schema.perks).where(eq(schema.perks.active, true));
  if (perks.length === 0) throw new Error("Run `npm run db:seed` first: there are no perks yet.");

  let created = 0;
  for (const [i, name] of NAMES.entries()) {
    const email = `${name.toLowerCase().replace(/[^a-z]+/g, ".")}@demo.invalid`;
    const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
    if (exists) continue;
    // Spread sign-ups over the last eight weeks, more of them recently.
    const daysAgo = Math.floor(Math.pow(rand(), 1.6) * 54) + (i % 3);
    const joinedAt = new Date(now.getTime() - daysAgo * DAY - Math.floor(rand() * DAY));
    // Demo accounts cannot be logged into: this is not a valid bcrypt hash.
    const [user] = await db.insert(schema.users).values({ email, name, passwordHash: "demo-account-no-login", createdAt: joinedAt }).returning();
    created += 1;
    if (rand() < 0.12) continue; // a few signed up and never joined

    await startDemoSubscription(db, user.id, joinedAt);
    for (let guard = 0; guard < 6; guard++) {
      const sub = await getSubscription(db, user.id);
      if (!sub || sub.currentPeriodEnd.getTime() > now.getTime()) break;
      await renewDemoSubscription(db, user.id);
    }
    const sub = (await getSubscription(db, user.id))!;
    const span = Math.max(1, now.getTime() - sub.currentPeriodStart.getTime());
    for (const perk of perks) {
      const wanted = Math.floor(rand() * ((perk.monthlyLimit ?? 3) + 1));
      for (let k = 0; k < wanted; k++) {
        const [{ used }] = await db
          .select({ used: count() })
          .from(schema.redemptions)
          .where(and(eq(schema.redemptions.userId, user.id), eq(schema.redemptions.perkId, perk.id), eq(schema.redemptions.periodStart, sub.currentPeriodStart)));
        if (perk.monthlyLimit != null && used >= perk.monthlyLimit) break;
        await db.insert(schema.redemptions).values({
          userId: user.id,
          perkId: perk.id,
          periodStart: sub.currentPeriodStart,
          redeemedAt: new Date(sub.currentPeriodStart.getTime() + Math.floor(rand() * span)),
        });
      }
    }
  }
  await sql.end();
  console.log(`demo members created: ${created}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
