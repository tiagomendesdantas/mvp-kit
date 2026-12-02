/**
 * Rule 2 against a real Postgres server with separate connections: many simultaneous taps,
 * a limit of one, exactly one redemption. Runs when TEST_DATABASE_URL is set
 * (for example the docker-compose database); skipped otherwise.
 */
import { count, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/db/schema";
import type { Database } from "@/db/types";
import { startDemoSubscription } from "@/lib/club/demo-billing";
import { redeemPerk } from "@/lib/club/perks";
import { hashPin } from "@/lib/club/pins";

const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("redemption under real concurrency (Postgres)", () => {
  let sql: ReturnType<typeof postgres>;
  let db: Database;
  const created: { userId?: string; partnerId?: string } = {};

  beforeAll(async () => {
    sql = postgres(url!, { max: 10, prepare: false, onnotice: () => {} });
    db = drizzle(sql, { schema }) as unknown as Database;
    await migrate(drizzle(sql), { migrationsFolder: "./drizzle" });
  });

  afterAll(async () => {
    if (created.userId) await db.delete(schema.users).where(eq(schema.users.id, created.userId));
    if (created.partnerId) await db.delete(schema.partners).where(eq(schema.partners.id, created.partnerId));
    await sql.end();
  });

  it("lets exactly one of ten simultaneous taps through a limit of one", async () => {
    const stamp = Date.now();
    const [user] = await db.insert(schema.users).values({ email: `race-${stamp}@example.com`, passwordHash: "x" }).returning();
    const [partner] = await db.insert(schema.partners).values({ name: `Race ${stamp}`, pinHash: await hashPin("4821") }).returning();
    const [perk] = await db.insert(schema.perks).values({ partnerId: partner.id, title: "One only", monthlyLimit: 1 }).returning();
    created.userId = user.id;
    created.partnerId = partner.id;
    const now = new Date();
    await startDemoSubscription(db, user.id, now);

    const results = await Promise.all(
      Array.from({ length: 10 }, () => redeemPerk(db, { userId: user.id, perkId: perk.id, pin: "4821", now })),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.filter((r) => !r.ok && r.reason === "limit_reached")).toHaveLength(9);
    const [{ n }] = await db.select({ n: count() }).from(schema.redemptions).where(eq(schema.redemptions.userId, user.id));
    expect(n).toBe(1);
  });
});
