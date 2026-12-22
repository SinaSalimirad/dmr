import {
  type DisplacementResult,
  displacementForGeometry,
  normalizeToolDiameters,
  normalizeToolGeometry,
  type ToolGeometry,
} from "./displacement";
import {
  CalculationError,
  checked,
  nonNegative,
  sum,
  sumKnown,
} from "./errors";
import type { BhaInput, DepthInput, ToolDiametersInput } from "./types";
import { resolveDepths } from "./wellbore";

export interface StringInterval extends ToolGeometry, DisplacementResult {
  topMD: number;
  bottomMD: number;
  kind: "bha" | "drill_pipe";
}

export interface DrillStringInput extends DepthInput {
  bha: readonly BhaInput[];
  drillPipe?: ToolDiametersInput;
}

export interface DrillStringResult {
  intervals: StringInterval[];
  totalBhaLengthFt: number;
  /** Full uniform pipe length measured from MD zero, before clipping to the return reference. */
  remainingDrillPipeLengthFt: number;
  partiallyInserted: boolean;
  totalSteelDisplacementBbl: number | null;
  totalInternalVolumeBbl: number | null;
  totalClosedDisplacementBbl: number;
}

function ordered<T extends { sortNumber: number }>(
  items: readonly T[],
  field: string,
) {
  const seen = new Set<number>();
  return items
    .map((item, index) => {
      const path = `${field}[${index}]`;
      const sort = nonNegative(item.sortNumber, `${path}.sortNumber`);
      if (!Number.isSafeInteger(sort) || seen.has(sort)) {
        throw new CalculationError(
          "out_of_range",
          `${path}.sortNumber`,
          "Sort numbers must be unique nonnegative integers.",
        );
      }
      seen.add(sort);
      return { item, path };
    })
    .sort((a, b) => a.item.sortNumber - b.item.sortNumber);
}

function resolveBha(input: readonly BhaInput[]): ToolGeometry[] {
  return ordered(input, "bha").flatMap(({ item, path }) => {
    if (item.geometryMode === "simple")
      return [normalizeToolGeometry(item, path)];
    if (item.components.length === 0) {
      throw new CalculationError(
        "missing_input",
        `${path}.components`,
        "Detailed geometry requires at least one component.",
      );
    }
    return ordered(item.components, `${path}.components`).map(
      ({ item: component, path: componentPath }) =>
        normalizeToolGeometry(component, componentPath),
    );
  });
}

export function calculateDrillString(
  input: DrillStringInput,
): DrillStringResult {
  const { surfaceReturnMD, bitDepth } = resolveDepths(input);
  const bhaFromBit = resolveBha(input.bha).reverse();
  const drillPipe =
    input.drillPipe === undefined
      ? undefined
      : normalizeToolDiameters(input.drillPipe, "drillPipe");
  const totalBhaLengthFt = sum(
    bhaFromBit.map(({ length }) => length),
    "totalBhaLengthFt",
  );
  const returnToBitLength = bitDepth - surfaceReturnMD;
  // Absorb a one-step floating-point difference where the fixed assembly meets the return.
  const meetsReturn =
    Math.abs(returnToBitLength - totalBhaLengthFt) <=
    Number.EPSILON * Math.max(returnToBitLength, totalBhaLengthFt);
  const fixedStringTopMD = meetsReturn
    ? surfaceReturnMD
    : bitDepth - totalBhaLengthFt;
  const remainingDrillPipeLengthFt = Math.max(0, fixedStringTopMD);
  const intervals: StringInterval[] = [];

  let previousTopMD = bitDepth;
  let lengthFromBit = 0;
  for (const component of bhaFromBit) {
    if (previousTopMD <= surfaceReturnMD) break;
    lengthFromBit += component.length;
    const topMD =
      lengthFromBit === totalBhaLengthFt
        ? Math.max(surfaceReturnMD, fixedStringTopMD)
        : Math.max(surfaceReturnMD, bitDepth - lengthFromBit);
    const length = previousTopMD - topMD;
    if (length <= 0) {
      throw new CalculationError(
        "out_of_range",
        "bha",
        "A component length cannot be represented at its measured depth.",
      );
    }
    const geometry = { ...component, length };
    intervals.push({
      ...geometry,
      ...displacementForGeometry(geometry),
      topMD,
      bottomMD: previousTopMD,
      kind: "bha",
    });
    previousTopMD = topMD;
  }

  if (previousTopMD > surfaceReturnMD) {
    if (drillPipe === undefined) {
      throw new CalculationError(
        "missing_input",
        "drillPipe",
        "Uniform drill pipe geometry is required above the fixed assembly.",
      );
    }
    const geometry = {
      ...drillPipe,
      length: checked(previousTopMD - surfaceReturnMD, "drillPipe.length"),
    };
    intervals.push({
      ...geometry,
      ...displacementForGeometry(geometry),
      topMD: surfaceReturnMD,
      bottomMD: previousTopMD,
      kind: "drill_pipe",
    });
  }
  intervals.reverse();
  return {
    intervals,
    totalBhaLengthFt,
    remainingDrillPipeLengthFt,
    partiallyInserted: fixedStringTopMD < surfaceReturnMD,
    totalSteelDisplacementBbl: sumKnown(
      intervals.map((interval) => interval.steelDisplacementBbl),
      "totalSteelDisplacementBbl",
    ),
    totalInternalVolumeBbl: sumKnown(
      intervals.map((interval) => interval.internalVolumeBbl),
      "totalInternalVolumeBbl",
    ),
    totalClosedDisplacementBbl: sum(
      intervals.map((interval) => interval.closedDisplacementBbl),
      "totalClosedDisplacementBbl",
    ),
  };
}
