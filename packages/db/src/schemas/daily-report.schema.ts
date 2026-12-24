import { date, integer, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";
import { well } from "./well.schema";

export const dailyReport = pgTable(
  "daily_report",
  {
    ...id,

    report_number: integer().notNull(),

    report_date: date().notNull(),

    well_id: uuid()
      .notNull()
      .references(() => well.id),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("daily_report_well_date_idx").on(
      table.well_id,
      table.report_date,
    ),
    uniqueIndex("daily_report_well_number_idx").on(
      table.well_id,
      table.report_number,
    ),
  ],
);
