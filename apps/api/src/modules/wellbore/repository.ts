import { db, type Transaction } from "@dmr/db/client";
import { wellbore as sections } from "@dmr/db/schemas";
import { and, eq } from "drizzle-orm";
import { findWell, lockWell } from "../well/repository";
import type { Row, SectionChanges } from "./types";

export const transaction = db.transaction.bind(db);

export async function listSections(id: string) {
  if (!(await findWell(id))) return null;
  return db
    .select()
    .from(sections)
    .where(eq(sections.well_id, id))
    .orderBy(sections.sort_order, sections.top_md, sections.id);
}

export const insertSections = (rows: Row[]) =>
  db.insert(sections).values(rows).returning();

export async function lockSections(tx: Transaction, id: string) {
  await lockWell(tx, id, true);
  return tx
    .select()
    .from(sections)
    .where(eq(sections.well_id, id))
    .for("update");
}

export async function changeSections(
  tx: Transaction,
  id: string,
  body: SectionChanges,
) {
  const scope = eq(sections.well_id, id);
  for (const row of body.deleted)
    await tx.delete(sections).where(and(scope, eq(sections.id, row.id)));
  for (const { version, ...row } of body.sections) {
    if (version === undefined)
      await tx.insert(sections).values({ ...row, well_id: id });
    else
      await tx
        .update(sections)
        .set({
          ...row,
          updated_at: new Date(Math.max(Date.now(), version + 1)),
        })
        .where(and(scope, eq(sections.id, row.id)));
  }
  return tx
    .select()
    .from(sections)
    .where(scope)
    .orderBy(sections.sort_order, sections.top_md, sections.id);
}
