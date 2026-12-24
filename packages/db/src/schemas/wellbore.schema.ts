import { WELLBORE_SECTION_TYPE } from "@dmr/constants";
import {
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";
import { well } from "./well.schema";

export const sectionType = pgEnum("section_type", WELLBORE_SECTION_TYPE);

export const wellbore = pgTable(
  "wellbore",
  {
    ...id,

    sort_order: integer("sort_order"),
    section_type: sectionType("section_type").notNull(),

    // Actual Geometry
    top_md: numeric("top_md", {
      precision: 10,
      scale: 4,
      mode: "number",
    }),

    bottom_md: numeric("bottom_md", {
      precision: 10,
      scale: 4,
      mode: "number",
    }),

    outer_diameter: numeric("outer_diameter", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    // Casing ID or Open Hole Diameter
    bore_diameter: numeric("bore_diameter", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    linear_weight: numeric("linear_weight", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    grade: varchar("grade", {
      length: 64,
    }),

    // Planned Geometry
    section_size: numeric("section_size", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    casing_size: numeric("casing_size", {
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    section_td: numeric("section_td", {
      precision: 10,
      scale: 4,
      mode: "number",
    }),

    // Relations
    well_id: uuid("well_id")
      .notNull()
      .references(() => well.id),

    ...timestamps,
  },
  (table) => [index("wellbore_well_id_idx").on(table.well_id)],
);
