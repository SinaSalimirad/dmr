import {
  pgEnum,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { id, timestamps } from "./shared/columns.schema";
import { well } from "./well.schema";

export const mudSystemType = pgEnum("mud_system_type", [
  "water_based",
  "oil_based",
  "brine",
]);

export const mudSystem = pgTable(
  "mud_system",
  {
    ...id,

    name: varchar({
      length: 128,
    }).notNull(),

    type: mudSystemType("type").notNull(),

    well_id: uuid()
      .references(() => well.id)
      .notNull(),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("mud_system_well_name_idx").on(table.well_id, table.name),
  ],
);
