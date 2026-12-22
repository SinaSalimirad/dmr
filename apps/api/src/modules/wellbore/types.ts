import type { wellbore } from "@dmr/db/schemas";
export type Row = typeof wellbore.$inferInsert;
export type SectionChanges = {
  sections: (Omit<Row, "well_id"> & { id: string; version?: number })[];
  deleted: { id: string; version: number }[];
};
