import { sql } from "drizzle-orm";
import {
  check,
  integer,
  numeric,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";
import { well } from "./well.schema";

export const pump = pgTable(
  "pump",
  {
    ...id,
    model: varchar("model", { length: 128 }),
    stroke_length: numeric({
      precision: 7,
      scale: 2,
      mode: "number",
    }).notNull(),
    sort_number: integer().notNull(), // sorting by draggable row sorting
    efficiency_percent: numeric({
      precision: 5,
      scale: 2,
      mode: "number",
    }).notNull(), // between 0.00 to 100.00
    liner_diameter: numeric({
      precision: 7,
      scale: 2,
      mode: "number",
    }).notNull(),

    // `SPM` can be null but the `Q` will be have no value or calculation
    spm: integer(),

    well_id: uuid()
      .references(() => well.id)
      .notNull(), // must assigned into a well
    ...timestamps,
  },
  (table) => [
    uniqueIndex("pumps_well_name_unique").on(table.well_id, table.model),
    check(
      "pumps_efficiency_percent_check",
      sql`${table.efficiency_percent} > 0
      AND ${table.efficiency_percent} <= 100`,
    ),
  ],
);

// gal_per_stroke will be calculate form these
