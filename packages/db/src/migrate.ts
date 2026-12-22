import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { closeDb, db } from "./client";

try {
  if (!process.env.PGHOST || !process.env.PGDATABASE || !process.env.PGUSER) {
    throw new Error(
      "Set PGHOST, PGDATABASE, and PGUSER to select the migration target",
    );
  }

  const migrationsFolder = fileURLToPath(
    new URL("../migrations", import.meta.url),
  );
  await migrate(db, { migrationsFolder });
} catch (error) {
  console.error("PostgreSQL migration failed", error);
  process.exitCode = 1;
} finally {
  await closeDb();
}
