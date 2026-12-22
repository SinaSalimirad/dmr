import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import {
  CalculationError,
  checked,
  finite,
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
  const diameterField = `${field}.boreDiameter`;
  const boreDiameter =
    input.boreDiameter === null
      ? null
      : positive(
          toInches(
            positive(input.boreDiameter, diameterField),
            input.diameterUnit,
            diameterField,
          ),
          diameterField,
        );
  return {
    topMD,
    bottomMD,
    boreDiameter,
    diameterField,
    kind: input.kind,
    priority: finite(input.priority ?? 0, `${field}.priority`),
  };
}

function resolveBoreDiameter(
  sections: ReturnType<typeof normalizeSection>[],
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
  const candidates = cased.length > 0 ? cased : active;
  const priority = candidates.reduce(
    (max, section) => Math.max(max, section.priority),
    Number.NEGATIVE_INFINITY,
  );
  const diameters = candidates
    .filter((section) => section.priority === priority)
    .map((section) => positive(section.boreDiameter, section.diameterField));
  const [boreDiameter] = diameters;
  if (diameters.some((diameter) => diameter !== boreDiameter)) {
    throw new CalculationError(
      "ambiguous_geometry",
      "sections",
      `Set the effective bore's priority for ${topMD}–${bottomMD} ft MD.`,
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
