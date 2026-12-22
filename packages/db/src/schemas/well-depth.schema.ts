import { numeric, pgTable, uuid } from "drizzle-orm/pg-core";
import { id, timestamps } from "./shared/columns.schema";
import { well } from "./well.schema";

export const wellDepth = pgTable("well-depth", {
  ...id,

  // `Bit Depth` can be null, because drillstring maybe not in the well
  bit_depth: numeric({
    precision: 7,
    scale: 2,
    mode: "number",
  }),

  well_id: uuid()
    .references(() => well.id)
    .notNull(), // must assigned into a well

  ...timestamps,
});
