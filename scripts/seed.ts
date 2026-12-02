/**
 * Seed the club: an admin account, partner businesses with their PINs, and perks.
 * Safe to run again: it only adds what is missing.  npm run db:seed
 */
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../src/db/schema";
import { hashPin } from "../src/lib/club/pins";

const PARTNERS = [
  {
    name: "Tide & Bean",
    category: "Coffee",
    pin: "4821",
    perks: [
      { title: "Free flat white", description: "One coffee on the house, any size.", monthlyLimit: 4 },
      { title: "Pastry with any drink", description: "A pastry from the counter when you buy a drink.", monthlyLimit: 2 },
    ],
  },
  {
    name: "Stillwater Yoga",
    category: "Classes",
    pin: "7350",
    perks: [
      { title: "Drop-in class", description: "Join any open class without booking a block.", monthlyLimit: 1 },
      { title: "20% off class passes", description: "Shown at the desk when you buy a pass.", monthlyLimit: null },
    ],
  },
  {
    name: "Flour & Salt Bakery",
    category: "Food",
    pin: "2096",
    perks: [{ title: "Loaf of the week, half price", description: "Ask for this week's loaf.", monthlyLimit: 2 }],
  },
  {
    name: "North Lane Books",
    category: "Shops",
    pin: "6114",
    perks: [{ title: "10% off any book", description: "Every visit, on anything in stock.", monthlyLimit: null }],
  },
];

async function main() {
  const url = process.env.DATABASE_URL ?? "postgres://kit:kit@localhost:54329/kit";
  const sql = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
  const db = drizzle(sql, { schema });

  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@example.com").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  const [existing] = await db.select().from(schema.users).where(eq(schema.users.email, email));
  if (!existing) {
    if (!password || password.length < 10) {
      throw new Error("Set SEED_ADMIN_PASSWORD (10+ characters) to create the first admin account.");
    }
    await db.insert(schema.users).values({ email, name: "Club admin", role: "admin", passwordHash: await bcrypt.hash(password, 10) });
    console.log(`admin created: ${email}`);
  }

  let sort = 0;
  for (const p of PARTNERS) {
    let [partner] = await db.select().from(schema.partners).where(eq(schema.partners.name, p.name));
    if (!partner) {
      [partner] = await db
        .insert(schema.partners)
        .values({ name: p.name, category: p.category, pinHash: await hashPin(p.pin) })
        .returning();
      console.log(`partner created: ${p.name} (PIN ${p.pin})`);
    }
    const have = await db.select().from(schema.perks).where(eq(schema.perks.partnerId, partner.id));
    for (const perk of p.perks) {
      sort += 1;
      if (!have.some((h) => h.title === perk.title)) {
        await db.insert(schema.perks).values({ partnerId: partner.id, sort, ...perk });
      }
    }
  }
  await sql.end();
  console.log("seed complete");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
