import { db, type Transaction } from "@dmr/db/client";
import {
  mudPit as pits,
  mudPitSnapshot as snapshots,
  mudSystem as systems,
  well,
} from "@dmr/db/schemas";
import { and, eq } from "drizzle-orm";
import type { PitChange, SystemChange } from "./types";

export const transaction = db.transaction.bind(db);

export async function lockWell(tx: Transaction, id: string, write: boolean) {
  const [record] = await tx
    .select()
    .from(well)
    .where(eq(well.id, id))
    .for(write ? "update" : "share");
  return record;
}

export async function read(tx: Transaction, id: string, date: string) {
  const pitList = await tx
    .select()
    .from(pits)
    .where(eq(pits.well_id, id))
    .orderBy(pits.sort_number, pits.id);
  const systemList = await tx
    .select()
    .from(systems)
    .where(eq(systems.well_id, id))
    .orderBy(systems.id);
  const rows = await tx
    .select({ snapshot: snapshots })
    .from(snapshots)
    .innerJoin(pits, eq(pits.id, snapshots.mud_pit_id))
    .where(and(eq(pits.well_id, id), eq(snapshots.report_date, date)))
    .orderBy(snapshots.id);
  return {
    date,
    pits: pitList,
    systems: systemList,
    rows: rows.map((row) => row.snapshot),
  };
}

export async function savePit(
  tx: Transaction,
  id: string,
  change: PitChange,
  sortNumber: number,
) {
  if (change.action === "removePit")
    await tx.delete(pits).where(eq(pits.id, change.id));
  else if (change.id)
    await tx
      .update(pits)
      .set({ name: change.name, capacity: change.capacity })
      .where(eq(pits.id, change.id));
  else
    await tx.insert(pits).values({
      name: change.name,
      capacity: change.capacity,
      well_id: id,
      sort_number: sortNumber,
    });
}

export async function saveSystem(
  tx: Transaction,
  id: string,
  change: SystemChange,
) {
  if (change.action === "removeSystem")
    await tx.delete(systems).where(eq(systems.id, change.id));
  else if (change.id)
    await tx
      .update(systems)
      .set({ name: change.name, type: change.type })
      .where(eq(systems.id, change.id));
  else
    await tx
      .insert(systems)
      .values({ well_id: id, name: change.name, type: change.type });
}

export async function saveSnapshot(
  tx: Transaction,
  existingId: string | undefined,
  values: typeof snapshots.$inferInsert,
) {
  if (existingId)
    await tx.update(snapshots).set(values).where(eq(snapshots.id, existingId));
  else await tx.insert(snapshots).values(values);
}
