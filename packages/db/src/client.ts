import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schemas";

const pool = new Pool({ connectionTimeoutMillis: 5_000 });

pool.on("error", (error) => {
  console.error("Unexpected error on an idle PostgreSQL connection", error);
});

export const db = drizzle(pool, { schema, casing: "snake_case" });

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export function closeDb(): Promise<void> {
  return pool.end();
}
