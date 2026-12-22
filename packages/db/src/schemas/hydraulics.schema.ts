import { date, jsonb, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { well } from "./well.schema";
export const hydraulicsDay = pgTable(
  "hydraulics_day",
  {
    well_id: uuid()
      .notNull()
      .references(() => well.id),
    report_date: date().notNull(),
    inputs: jsonb().notNull(),
  },
  (t) => [primaryKey({ columns: [t.well_id, t.report_date] })],
);
