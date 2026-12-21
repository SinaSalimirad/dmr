import { asc, eq } from "drizzle-orm";
import { db } from "./client";
import { well, wellbore } from "./schemas";

// Temporary parent for Wellbore until the project has a well selector.
export const seedWellId = "22cd41d1-d33f-4e98-8e69-61c23670d69b";

export async function listSections(wellId: string) {
  const parent = await db.query.well.findFirst({
    where: eq(well.id, wellId),
    columns: { id: true },
  });
  if (!parent) return null;
  return db
    .select()
    .from(wellbore)
    .where(eq(wellbore.well_id, wellId))
    .orderBy(asc(wellbore.top_md), asc(wellbore.id));
}

export function insertSections(rows: (typeof wellbore.$inferInsert)[]) {
  return db.insert(wellbore).values(rows).returning();
}
