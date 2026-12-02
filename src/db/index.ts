import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";
import type { Database } from "./types";

// One pool per server process, kept across hot reloads in development.
const globalForDb = globalThis as unknown as { kitSql?: ReturnType<typeof postgres> };

const sql =
  globalForDb.kitSql ??
  postgres(env.DATABASE_URL, {
    max: 5,
    // Works behind transaction-mode poolers (Neon, PgBouncer).
    prepare: false,
  });
if (process.env.NODE_ENV !== "production") globalForDb.kitSql = sql;

export const db = drizzle(sql, { schema }) as unknown as Database;
export { schema };
