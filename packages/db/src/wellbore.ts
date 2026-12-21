import { and, asc, eq, sql } from "drizzle-orm";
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

export class SectionConflict extends Error {}

type SectionChange = Omit<
  typeof wellbore.$inferInsert,
  "well_id" | "created_at" | "updated_at"
> & { id: string; version?: number };

function currentSection(wellId: string, id: string, version: number) {
  return and(
    eq(wellbore.well_id, wellId),
    eq(wellbore.id, id),
    sql`date_trunc('milliseconds', ${wellbore.updated_at}) = ${new Date(version).toISOString()}::timestamptz`,
  );
}

export function changeSections(
  wellId: string,
  changes: {
    sections: SectionChange[];
    deleted: { id: string; version: number }[];
  },
) {
  return db.transaction(async (tx) => {
    for (const { id, version } of changes.deleted) {
      const [removed] = await tx
        .delete(wellbore)
        .where(currentSection(wellId, id, version))
        .returning({ id: wellbore.id });
      if (!removed) throw new SectionConflict();
    }
    const inserts = [];
    for (const { id, version, ...fields } of changes.sections) {
      if (version === undefined) {
        inserts.push({ ...fields, id, well_id: wellId });
        continue;
      }
      const [updated] = await tx
        .update(wellbore)
        .set({
          ...fields,
          updated_at: sql`greatest(clock_timestamp(), ${wellbore.updated_at} + interval '1 millisecond')`,
        })
        .where(currentSection(wellId, id, version))
        .returning({ id: wellbore.id });
      if (!updated) throw new SectionConflict();
    }
    if (inserts.length) await tx.insert(wellbore).values(inserts);
    return tx
      .select()
      .from(wellbore)
      .where(eq(wellbore.well_id, wellId))
      .orderBy(asc(wellbore.top_md), asc(wellbore.id));
  });
}
