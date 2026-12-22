import { z } from "zod";

const name = z.string().trim().min(1).max(128);
const amount = z
  .number()
  .nonnegative()
  .lt(1e6)
  .refine((x) => Number(x.toFixed(4)) === x);
export const mudDate = z.iso.date().refine((d) => !d.startsWith("0000"));
const id = z.uuid();
export const mudChange = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("pit"),
    id: id.optional(),
    name,
    capacity: amount.refine((x) => x > 0),
  }),
  z.strictObject({
    action: z.literal("system"),
    id: id.optional(),
    name,
    type: z.enum(["water_based", "oil_based", "brine"]),
  }),
  z.strictObject({ action: z.literal("removePit"), id }),
  z.strictObject({ action: z.literal("removeSystem"), id }),
  z.strictObject({
    action: z.literal("daily"),
    rows: z
      .array(
        z.strictObject({
          mud_pit_id: id,
          status: z.enum(["active", "reserve", "not_mud"]),
          in_loop: z.boolean().nullable().optional(),
          volume: amount,
          mud_weight: amount.refine((x) => x > 0 && x < 1000).nullable(),
          mud_system_id: id.nullable(),
        }),
      )
      .refine(
        (rows) => new Set(rows.map((r) => r.mud_pit_id)).size === rows.length,
      ),
  }),
]);
export type MudChange = z.infer<typeof mudChange>;
export const mudRequest = z.strictObject({
  date: mudDate,
  revision: z.string().length(64),
  change: mudChange,
});
