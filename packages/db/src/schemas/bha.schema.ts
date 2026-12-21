import { sql } from "drizzle-orm";
import {
  check,
  integer,
  numeric,
  pgEnum,
  pgTable,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { BHA_GEOMETRY_MODE, BHA_TOOL_TYPE } from "@/dmr/constants";
import { id, timestamps } from "./shared/columns.schema";
import { well } from "./well.schema";

export const geometryMode = pgEnum("geometry_mode", BHA_GEOMETRY_MODE);
export const toolType = pgEnum("tool_type", BHA_TOOL_TYPE);

export const bha = pgTable(
  "bha",
  {
    ...id,

    geometry_mode: geometryMode("geometry_mode").default("simple").notNull(),

    sort_number: integer("sort_number").notNull(),

    tool_type: toolType("tool_type").notNull(),

    length: numeric("length", {
      precision: 10,
      scale: 4,
      mode: "number",
    }),

    outer_diameter: numeric("outer_diameter", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    inner_diameter: numeric("inner_diameter", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    // Relations
    well_id: uuid("well_id")
      .notNull()
      .references(() => well.id),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("bha_well_sort_idx").on(table.well_id, table.sort_number),

    check("bha_valid_sort_number", sql`${table.sort_number} >= 0`),

    check(
      "bha_valid_geometry",
      sql`
        (
          ${table.geometry_mode} = 'simple'
          AND ${table.length} IS NOT NULL
          AND ${table.outer_diameter} IS NOT NULL
          AND ${table.inner_diameter} IS NOT NULL
          AND ${table.length} > 0
          AND ${table.outer_diameter} > 0
          AND ${table.inner_diameter} >= 0
          AND ${table.inner_diameter} < ${table.outer_diameter}
        )
        OR
        (
          ${table.geometry_mode} = 'detailed'
          AND ${table.length} IS NULL
          AND ${table.outer_diameter} IS NULL
          AND ${table.inner_diameter} IS NULL
        )
      `,
    ),
  ],
);
