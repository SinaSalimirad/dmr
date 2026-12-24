import {
  BHA_GEOMETRY_MODE,
  BHA_TOOL_TYPE,
  WELLBORE_SECTION_TYPE,
} from "@dmr/constants";
import { z } from "zod";
import { mudDate } from "./mud.validation";

const id = z.string().min(1).max(64);
const nullable = z.number().nullable();
const geometry = {
  length: nullable,
  outer_diameter: nullable,
  inner_diameter: nullable,
};
function orderedRows<T extends z.ZodType<{ id: string }>>(schema: T) {
  return z
    .array(schema)
    .refine(
      (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
      "Duplicate row ID",
    );
}
const components = orderedRows(
  z.strictObject({
    ...geometry,
    id,
    name: z.string(),
    length: z.number(),
    outer_diameter: z.number(),
  }),
);
const bha = orderedRows(
  z.strictObject({
    ...geometry,
    id,
    tool_type: z.enum(BHA_TOOL_TYPE),
    geometry_mode: z.enum(BHA_GEOMETRY_MODE),
    components,
  }),
);
const pumps = orderedRows(
  z.strictObject({
    id,
    model: z.string().nullable(),
    routed: z.boolean(),
    liner_diameter: z.number(),
    stroke_length: z.number(),
    efficiency_percent: z.number(),
    spm: z.int().nullable(),
  }),
);
const operating = z.strictObject({
  bit_depth: nullable,
  total_depth: nullable,
  surface_return_md: z.number(),
  drill_pipe_od: nullable,
  drill_pipe_id: nullable,
  spp: nullable,
});
const sections = orderedRows(
  z
    .strictObject({
      id,
      section_type: z.enum(WELLBORE_SECTION_TYPE),
      top_md: nullable,
      bottom_md: nullable,
      bore_diameter: nullable,
      outer_diameter: nullable,
      linear_weight: nullable,
      grade: z.string().nullable(),
      // Discard the legacy field when reading stored daily snapshots.
      priority: z.int().optional(),
    })
    .transform(({ priority: _, ...section }) => section),
);
export const hydraulicInputs = z.strictObject({
  sections,
  bha,
  pumps,
  operating,
});
export const hydraulicRequest = z.strictObject({
  date: mudDate,
  revision: z.string().length(64),
  change: z.discriminatedUnion("area", [
    z.strictObject({
      area: z.literal("initialize"),
      source: mudDate.nullable(),
    }),
    z.strictObject({ area: z.literal("geometry") }),
    z.strictObject({ area: z.literal("bha"), rows: bha }),
    z.strictObject({ area: z.literal("pumps"), rows: pumps }),
    z.strictObject({
      area: z.literal("operating"),
      value: operating,
    }),
  ]),
});
export type HydraulicRequest = z.infer<typeof hydraulicRequest>;
export type HydraulicInputs = z.infer<typeof hydraulicInputs>;
