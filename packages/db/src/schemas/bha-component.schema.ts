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
import { bha } from "./bha.schema";
import { id, timestamps } from "./shared/columns.schema";

export const bhaComponent = pgTable(
  "bha_component",
  {
    ...id,

    name: varchar("name", {
      length: 128,
    }).notNull(),

    sort_number: integer("sort_number").notNull(),

    length: numeric("length", {
      precision: 10,
      scale: 4,
      mode: "number",
    }).notNull(),

    outer_diameter: numeric("outer_diameter", {
      precision: 7,
      scale: 4,
      mode: "number",
    }).notNull(),

    inner_diameter: numeric("inner_diameter", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    // Relations
    bha_id: uuid("bha_id")
      .notNull()
      .references(() => bha.id, {
        onDelete: "cascade",
      }),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("bha_component_sort_idx").on(table.bha_id, table.sort_number),

    check("bha_component_valid_sort_number", sql`${table.sort_number} >= 0`),

    check("bha_component_valid_length", sql`${table.length} > 0`),

    check(
      "bha_component_valid_outer_diameter",
      sql`${table.outer_diameter} > 0`,
    ),

    check(
      "bha_component_valid_inner_diameter",
      sql`
        ${table.inner_diameter} >= 0
        AND ${table.inner_diameter} < ${table.outer_diameter}
      `,
    ),
  ],
);
