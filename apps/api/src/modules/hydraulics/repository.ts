import type { Transaction } from "@dmr/db/client";
import { hydraulicsDay as day, wellbore as w } from "@dmr/db/schemas";
import { hydraulicInputs } from "@dmr/validations";
import { and, eq } from "drizzle-orm";
import type { HydraulicInputs } from "./types";

export { lockWell, read as readMud, transaction } from "../mud/repository";

export async function inputs(tx: Transaction, id: string, date: string) {
  const [row] = await tx
    .select()
    .from(day)
    .where(and(eq(day.well_id, id), eq(day.report_date, date)));
  return row ? hydraulicInputs.parse(row.inputs) : null;
}
export function geometry(tx: Transaction, id: string) {
  return tx
    .select({
      id: w.id,
      section_type: w.section_type,
      top_md: w.top_md,
      bottom_md: w.bottom_md,
      bore_diameter: w.bore_diameter,
      outer_diameter: w.outer_diameter,
      linear_weight: w.linear_weight,
      grade: w.grade,
    })
    .from(w)
    .where(eq(w.well_id, id))
    .orderBy(w.top_md, w.id);
}
export function save(
  tx: Transaction,
  id: string,
  date: string,
  inputs: HydraulicInputs,
) {
  return tx
    .insert(day)
    .values({ well_id: id, report_date: date, inputs })
    .onConflictDoUpdate({
      target: [day.well_id, day.report_date],
      set: { inputs },
    });
}
