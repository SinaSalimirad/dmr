import { CalculationError } from "./errors";
import type { Section } from "./hydraulics";
import type { WellboreSectionInput } from "./types";

export function toWellboreInputs(
  rows: readonly Section[],
): WellboreSectionInput[] {
  const sections: WellboreSectionInput[] = [];
  for (const row of rows) {
    const {
      top_md,
      bottom_md,
      bore_diameter,
      outer_diameter,
      linear_weight,
      grade,
    } = row;
    if (
      [
        top_md,
        bottom_md,
        bore_diameter,
        outer_diameter,
        linear_weight,
        grade,
      ].every((value) => value === null)
    )
      continue;
    if (top_md === null || bottom_md === null || bore_diameter === null)
      throw new CalculationError(
        "missing_input",
        `sections.${row.id}`,
        `Incomplete actual geometry for section ${row.id}`,
      );
    sections.push({
      topMD: top_md,
      bottomMD: bottom_md,
      boreDiameter: bore_diameter,
      kind: row.section_type === "open_hole" ? "open_hole" : "cased",
      depthUnit: "ft",
      diameterUnit: "in",
      outerDiameter: row.section_type === "open_hole" ? null : outer_diameter,
    });
  }
  return sections;
}
