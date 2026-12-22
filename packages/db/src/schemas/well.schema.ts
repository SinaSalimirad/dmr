import { pgTable, varchar } from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";

export const well = pgTable("well", {
  ...id,

  name: varchar("name", {
    length: 128,
  }).notNull(),

  //   designation: designation(),
  //   type: wellType("type").notNull(),
  //   rig_name: varchar({ length: 64 }),
  //   rig_type: rigType().notNull(),
  //   water_depth: integer("water_depth"),

  //   project_id: uuid().notNull(),

  ...timestamps,
});
