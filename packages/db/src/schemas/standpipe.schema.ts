import { numeric, pgTable } from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";

export const standpipe = pgTable("standpipe", {
  ...id,
  measure: numeric({
    precision: 7,
    scale: 2,
    mode: "number",
  }).notNull(),
  ...timestamps,
});
