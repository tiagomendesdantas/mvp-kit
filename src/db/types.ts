import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type * as schema from "./schema";

/** Any Drizzle Postgres connection or transaction over this schema, whatever the driver. */
export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;
