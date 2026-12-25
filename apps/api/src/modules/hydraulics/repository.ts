import type { Transaction } from "@dmr/db/client";
import { hydraulicsDay as day, wellbore as w } from "@dmr/db/schemas";
import { hydraulicInputs } from "@dmr/validations";
import { and, eq, sql } from "drizzle-orm";
import type { HydraulicInputs } from "./types";

export { read as readMud, transaction } from "../mud/repository";

// Older records may include a geometry copy. Only read equipment and operating values.
const equipment = hydraulicInputs
  .partial({ sections: true })
  .transform(({ bha, pumps, operating }) => ({ bha, pumps, operating }));

export async function inputs(tx: Transaction, id: string, date: string) {
  const [row] = await tx
    .select()
    .from(day)
    .where(and(eq(day.well_id, id), eq(day.report_date, date)));
  return row ? equipment.parse(row.inputs) : null;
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
  inputs: Omit<HydraulicInputs, "sections">,
) {
  return tx
    .insert(day)
    .values({ well_id: id, report_date: date, inputs })
    .onConflictDoUpdate({
      target: [day.well_id, day.report_date],
      // Leave legacy geometry untouched when updating operating inputs.
      set: { inputs: sql`${day.inputs} || excluded.inputs` },
    });
}
