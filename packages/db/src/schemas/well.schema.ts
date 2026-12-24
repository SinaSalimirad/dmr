import { pgTable, varchar } from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";

export const well = pgTable("well", {
  ...id,

  name: varchar("name", {
    length: 128,
  }).notNull(),

  ...timestamps,
});
