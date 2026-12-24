import { db, type Transaction } from "@dmr/db/client";
import { well } from "@dmr/db/schemas";
import type { WellInput } from "@dmr/validations";
import { eq } from "drizzle-orm";

export function listWells() {
  return db.select().from(well).orderBy(well.name, well.id);
}
export async function findWell(id: string) {
  const [row] = await db.select().from(well).where(eq(well.id, id));
  return row;
}
export async function createWell(input: WellInput) {
  const [row] = await db.insert(well).values(input).returning();
  return row;
}
export async function lockWell(tx: Transaction, id: string, write: boolean) {
  const [row] = await tx
    .select()
    .from(well)
    .where(eq(well.id, id))
    .for(write ? "update" : "share");
  if (!row) throw new MissingWell("Well not found.");
  return row;
}
export class MissingWell extends Error {}
