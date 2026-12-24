import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import {
  CalculationError,
  checked,
  nonNegative,
  positive,
  sum,
} from "./errors";
import type { DepthInput, WellboreInput, WellboreSectionInput } from "./types";
import { toFeet, toInches } from "./units";

export interface BoreInterval {
  topMD: number;
  bottomMD: number;
  length: number;
  boreDiameter: number;
  holeCapacityBblPerFt: number;
  holeVolumeBbl: number;
}

export interface WellboreResult {
  surfaceReturnMD: number;
  bitDepth: number;
  totalDepth: number;
  intervals: BoreInterval[];
  holeVolumeToBitDepthBbl: number;
  holeVolumeToTotalDepthBbl: number;
}

export function resolveDepths(
  input: DepthInput,
): Pick<WellboreResult, "surfaceReturnMD" | "bitDepth" | "totalDepth"> {
  const surfaceReturnMD = toFeet(
    nonNegative(input.surfaceReturnMD ?? 0, "surfaceReturnMD"),
    input.depthUnit,
    "surfaceReturnMD",
  );
  const bitDepth = toFeet(
    nonNegative(input.bitDepth, "bitDepth"),
    input.depthUnit,
    "bitDepth",
  );
  const totalDepth = toFeet(
    nonNegative(input.totalDepth, "totalDepth"),
    input.depthUnit,
    "totalDepth",
  );
  if (bitDepth < surfaceReturnMD) {
    throw new CalculationError(
      "out_of_range",
      "bitDepth",
      "Bit depth must reach the surface return reference.",
    );
  }
  if (totalDepth < bitDepth) {
    throw new CalculationError(
      "out_of_range",
      "totalDepth",
      "Total depth must reach the bit.",
    );
  }
  return { surfaceReturnMD, bitDepth, totalDepth };
}

function normalizeSection(
  input: WellboreSectionInput,
  index: number,
  defaultDepthUnit: DepthInput["depthUnit"],
) {
  const field = `sections[${index}]`;
  const depthUnit = input.depthUnit ?? defaultDepthUnit;
  const topMD = toFeet(
    nonNegative(input.topMD, `${field}.topMD`),
    depthUnit,
    `${field}.topMD`,
  );
  const bottomMD = toFeet(
    nonNegative(input.bottomMD, `${field}.bottomMD`),
    depthUnit,
    `${field}.bottomMD`,
  );
  if (bottomMD <= topMD) {
    throw new CalculationError(
      "out_of_range",
      `${field}.bottomMD`,
      "Bottom MD must be greater than top MD.",
    );
  }
  function diameter(value: number, name: string) {
    const path = `${field}.${name}`;
    return positive(
      toInches(positive(value, path), input.diameterUnit, path),
      path,
    );
  }
  const boreDiameter =
    input.boreDiameter === null
      ? null
      : diameter(input.boreDiameter, "boreDiameter");
  const outerDiameter =
    input.kind === "cased" && input.outerDiameter != null
      ? diameter(input.outerDiameter, "outerDiameter")
      : null;
  if (
    outerDiameter !== null &&
    boreDiameter !== null &&
    boreDiameter >= outerDiameter
  ) {
    throw new CalculationError(
      "out_of_range",
      `${field}.boreDiameter`,
      "Casing ID must be smaller than its OD.",
    );
  }
  return {
    topMD,
    bottomMD,
    boreDiameter,
    outerDiameter,
    diameterField: `${field}.boreDiameter`,
    kind: input.kind,
  };
}

type Section = ReturnType<typeof normalizeSection>;

function resolveCasing(casing: Section[]) {
  const strings = casing.map((s) => ({
    id: positive(s.boreDiameter, s.diameterField),
    od: s.outerDiameter,
    section: s,
  }));
  // With equal IDs, a missing OD cannot prove interference with the other string.
  strings.sort((a, b) => a.id - b.id || (a.od ?? 0) - (b.od ?? 0));
  for (let i = 1; i < strings.length; i++) {
    const inner = strings[i - 1];
    const outer = strings[i];
    if (inner.od !== null && inner.od > outer.id) {
      const top = Math.max(inner.section.topMD, outer.section.topMD);
      const bottom = Math.min(inner.section.bottomMD, outer.section.bottomMD);
      throw new CalculationError(
        "out_of_range",
        "sections",
        `Casing OD ${inner.od} in exceeds the enclosing ID ${outer.id} in at ${top}–${bottom} ft MD.`,
      );
    }
  }
  return strings[0].id;
}

// A shoe can be known before TD or the open-hole geometry is available.
export function deepestCasingShoe(
  inputs: readonly WellboreSectionInput[],
  surfaceReturnMD: number,
  totalDepth: number | null,
): number | null {
  const casing = inputs
    .filter((s) => s.kind === "cased")
    .map((s, i) => normalizeSection(s, i, "ft"));
  let shoe: number | null = null;
  for (const section of casing) {
    const md = section.bottomMD;
    if (md <= surfaceReturnMD || (totalDepth !== null && md > totalDepth))
      continue;
    const above = casing.filter((s) => s.topMD < md && s.bottomMD >= md);
    if (
      resolveCasing(above) === section.boreDiameter &&
      (shoe === null || md > shoe)
    )
      shoe = md;
  }
  return shoe;
}

function resolveBoreDiameter(
  sections: Section[],
  topMD: number,
  bottomMD: number,
): number {
  const active = sections.filter(
    (section) => section.topMD <= topMD && section.bottomMD >= bottomMD,
  );
  if (active.length === 0) {
    throw new CalculationError(
      "geometry_gap",
      "sections",
      `No bore geometry covers ${topMD}–${bottomMD} ft MD.`,
    );
  }
  const cased = active.filter((section) => section.kind === "cased");
  if (cased.length) return resolveCasing(cased);
  const diameters = active.map((section) =>
    positive(section.boreDiameter, section.diameterField),
  );
  const [boreDiameter] = diameters;
  if (diameters.some((diameter) => diameter !== boreDiameter)) {
    throw new CalculationError(
      "ambiguous_geometry",
      "sections",
      `Check conflicting open-hole diameters at ${topMD}–${bottomMD} ft MD.`,
    );
  }
  return boreDiameter;
}

export function calculateWellbore(input: WellboreInput): WellboreResult {
  const depths = resolveDepths(input);
  const { surfaceReturnMD, bitDepth, totalDepth } = depths;
  const sections = input.sections.map((section, index) =>
    normalizeSection(section, index, input.depthUnit),
  );
  const boundaries = new Set([surfaceReturnMD, totalDepth]);
  for (const section of sections) {
    for (const md of [section.topMD, section.bottomMD]) {
      if (md > surfaceReturnMD && md < totalDepth) boundaries.add(md);
    }
  }

  const sorted = [...boundaries].sort((a, b) => a - b);
  const intervals: BoreInterval[] = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const topMD = sorted[index - 1];
    const bottomMD = sorted[index];
    const boreDiameter = resolveBoreDiameter(sections, topMD, bottomMD);
    const previous = intervals.at(-1);
    if (previous?.boreDiameter === boreDiameter) {
      previous.bottomMD = bottomMD;
      previous.length = bottomMD - previous.topMD;
      previous.holeVolumeBbl = checked(
        previous.holeCapacityBblPerFt * previous.length,
        "holeVolumeBbl",
      );
    } else {
      const length = bottomMD - topMD;
      const holeCapacityBblPerFt = checked(
        boreDiameter ** 2 / ENGINEERING_CONSTANTS.VOLUME_FACTOR,
        "holeCapacityBblPerFt",
      );
      intervals.push({
        topMD,
        bottomMD,
        length,
        boreDiameter,
        holeCapacityBblPerFt,
        holeVolumeBbl: checked(holeCapacityBblPerFt * length, "holeVolumeBbl"),
      });
    }
  }
  return {
    ...depths,
    intervals,
    holeVolumeToBitDepthBbl: sum(
      intervals.map(
        ({ topMD, bottomMD, holeCapacityBblPerFt }) =>
          holeCapacityBblPerFt *
          Math.max(0, Math.min(bitDepth, bottomMD) - topMD),
      ),
      "holeVolumeToBitDepthBbl",
    ),
    holeVolumeToTotalDepthBbl: sum(
      intervals.map((interval) => interval.holeVolumeBbl),
      "holeVolumeToTotalDepthBbl",
    ),
  };
}
