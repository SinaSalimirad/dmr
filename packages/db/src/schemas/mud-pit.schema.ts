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

export const mudPit = pgTable(
  "mud_pit",
  {
    ...id,

    name: varchar("name", {
      length: 128,
    }).notNull(),

    capacity: numeric({
      precision: 10,
      scale: 4,
      mode: "number",
    }).notNull(),

    sort_number: integer().notNull(),

    well_id: uuid()
      .references(() => well.id)
      .notNull(),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("mud_pits_well_name_idx").on(table.well_id, table.name),

    check("mud_pits_capacity_check", sql`${table.capacity} > 0`),
    check("mud_pits_sort_number_check", sql`${table.sort_number} >= 0`),
  ],
);
