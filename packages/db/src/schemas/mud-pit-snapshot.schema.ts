import { sql } from "drizzle-orm";
import {
  check,
  date,
  numeric,
  pgEnum,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { mudPit } from "./mud-pit.schema";
import { id, timestamps } from "./shared/columns.schema";

export const mudPitStatus = pgEnum("mud_pit_status", [
  "active",
  "reserve",
  "not_mud",
]);

export const mudPitSnapshot = pgTable(
  "mud_pit_snapshot",
  {
    ...id,

    // Snapshot
    pit_name: varchar({
      length: 128,
    }).notNull(),

    pit_capacity: numeric({
      precision: 10,
      scale: 4,
      mode: "number",
    }).notNull(),

    // Daily information
    report_date: date().notNull(),

    status: mudPitStatus("status").notNull(),

    volume: numeric({
      precision: 10,
      scale: 4,
      mode: "number",
    }).notNull(),

    mud_weight: numeric({
      precision: 7,
      scale: 4,
      mode: "number",
    }),

    // Relations
    mud_pit_id: uuid()
      .references(() => mudPit.id)
      .notNull(),

    ...timestamps,
  },
  (table) => [
    uniqueIndex("mud_pit_snapshot_date_idx").on(
      table.mud_pit_id,
      table.report_date,
    ),

    check("mud_pit_snapshot_capacity_check", sql`${table.pit_capacity} > 0`),

    check("mud_pit_snapshot_volume_check", sql`${table.volume} >= 0`),

    check("mud_pit_snapshot_weight_check", sql`${table.mud_weight} > 0`),
  ],
);
