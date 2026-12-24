import { WELLBORE_SECTION_TYPE } from "@dmr/constants";
import { z } from "zod";
import { numeric } from "./libs/numeric";

const sectionType = z.enum(WELLBORE_SECTION_TYPE, {
  error: "Choose a valid section type.",
});
const depth = numeric(10, 4);
const positiveDepth = depth.pipe(z.number().positive());
const positiveMeasure = numeric(7, 4).pipe(z.number().positive());

export const wellbore = z
  .strictObject({
    section_type: sectionType,
    top_md: depth.pipe(z.number().nonnegative()),
    bottom_md: positiveDepth.nullish(),
    outer_diameter: positiveMeasure.nullish(),
    bore_diameter: positiveMeasure.nullish(),
    linear_weight: positiveMeasure.nullish(),
    grade: z.string().max(64).nullish(),
    section_size: positiveMeasure.nullish(),
    casing_size: positiveMeasure.nullish(),
    section_td: depth.pipe(z.number().nonnegative()).nullish(),
  })
  .superRefine((row, ctx) => {
    if (row.bottom_md != null && row.bottom_md <= row.top_md) {
      ctx.addIssue({
        code: "custom",
        path: ["bottom_md"],
        message: "Bottom MD must exceed Top MD.",
      });
    }
    if (
      row.section_type !== "open_hole" &&
      row.bore_diameter != null &&
      row.outer_diameter != null &&
      row.bore_diameter >= row.outer_diameter
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["bore_diameter"],
        message: "Casing ID must be smaller than OD.",
      });
    }
  });

// Drafts can be incomplete. Keep the original text so fractions remain editable.
const draftNumber = z.union([z.string(), z.number()]).nullish();
const draftSection = z.strictObject({
  id: z.string().min(1),
  section_type: sectionType,
  top_md: draftNumber,
  bottom_md: draftNumber,
  outer_diameter: draftNumber,
  bore_diameter: draftNumber,
  linear_weight: draftNumber,
  grade: z.string().nullish(),
  section_size: draftNumber,
  casing_size: draftNumber,
  section_td: draftNumber,
});
export type Section = z.infer<typeof draftSection>;
function uniqueIds(rows: { id: string }[]) {
  return new Set(rows.map((row) => row.id)).size === rows.length;
}

export const storedSections = z
  .array(draftSection)
  .refine(uniqueIds, "Duplicate section IDs.");

// Validate the parsed values without replacing the input text in Form or Eden.
export const wellboreSchema = z.strictObject({
  sections: storedSections.superRefine((rows, ctx) => {
    rows.forEach(({ id, ...values }, index) => {
      const result = wellbore.safeParse(values);
      if (result.success) return;
      for (const issue of result.error.issues) {
        ctx.addIssue({
          code: "custom",
          path: [index, ...issue.path],
          message: issue.message,
        });
      }
    });
  }),
});

export const wellboreValidationError = z.object({
  valid: z.literal(false),
  issues: z.array(z.object({ path: z.string(), message: z.string() })),
});

export const createSectionsSchema = z.strictObject({
  sections: z
    .array(wellbore.safeExtend({ id: z.uuid() }))
    .min(1)
    .refine(uniqueIds, "Duplicate section IDs."),
});

const revision = z.number().int().nonnegative().max(8640000000000000);
const deletedSection = z.strictObject({ id: z.uuid(), version: revision });
export const deleteSectionsSchema = z.strictObject({
  deleted: z
    .array(deletedSection)
    .min(1)
    .refine(uniqueIds, "Duplicate section IDs."),
});

export const changeSectionsSchema = z
  .strictObject({
    sections: z.array(
      wellbore.safeExtend({
        id: z.uuid(),
        version: revision.optional(),
        sort_order: z.int32().nonnegative().optional(),
      }),
    ),
    deleted: z.array(deletedSection),
  })
  .refine(
    ({ sections, deleted }) => uniqueIds([...sections, ...deleted]),
    "A section can only be changed once.",
  )
  .refine(
    ({ sections, deleted }) => sections.length + deleted.length > 0,
    "No changes supplied.",
  );
