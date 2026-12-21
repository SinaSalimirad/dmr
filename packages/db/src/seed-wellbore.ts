import { closeDb, db } from "./client";
import { well } from "./schemas";
import { seedWellId } from "./wellbore";

try {
  if (!process.env.PGHOST || !process.env.PGDATABASE || !process.env.PGUSER) {
    throw new Error("Configure PGHOST, PGDATABASE and PGUSER before seeding.");
  }
  const created = await db
    .insert(well)
    .values({ id: seedWellId, name: "DMR Demo Well" })
    .onConflictDoNothing({ target: well.id })
    .returning({ id: well.id });
  console.log(
    created.length ? "Demo well created." : "Demo well already exists.",
  );
} finally {
  await closeDb();
}
