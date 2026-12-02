import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import * as schema from "@/db/schema";
import type { Database } from "@/db/types";
import { hashPin } from "@/lib/club/pins";

/** A fresh in-memory Postgres (PGlite) with the real migrations applied. */
export async function testDb(): Promise<Database> {
  const db = drizzle(new PGlite(), { schema });
  await migrate(db, { migrationsFolder: "./drizzle" });
  return db as unknown as Database;
}

let n = 0;

export async function addUser(db: Database, over: Partial<typeof schema.users.$inferInsert> = {}) {
  n += 1;
  const [u] = await db
    .insert(schema.users)
    .values({ email: `member${n}@example.com`, passwordHash: "x", name: `Member ${n}`, ...over })
    .returning();
  return u;
}

export async function addPartner(db: Database, pin = "4821", over: Partial<typeof schema.partners.$inferInsert> = {}) {
  const [p] = await db
    .insert(schema.partners)
    .values({ name: "Corner Coffee", category: "Café", pinHash: await hashPin(pin), ...over })
    .returning();
  return p;
}

export async function addPerk(db: Database, partnerId: string, over: Partial<typeof schema.perks.$inferInsert> = {}) {
  const [p] = await db
    .insert(schema.perks)
    .values({ partnerId, title: "Free flat white", monthlyLimit: 2, ...over })
    .returning();
  return p;
}
