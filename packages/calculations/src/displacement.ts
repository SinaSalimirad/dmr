import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import { CalculationError, checked, nonNegative, positive } from "./errors";
import type { ToolDiametersInput, ToolGeometryInput } from "./types";
import { toFeet, toInches } from "./units";

export interface ToolDiameters {
  outerDiameter: number;
  innerDiameter: number | null;
}

export interface ToolGeometry extends ToolDiameters {
  length: number;
}

export interface DisplacementResult {
  steelDisplacementCapacityBblPerFt: number | null;
  internalCapacityBblPerFt: number | null;
  closedDisplacementCapacityBblPerFt: number;
  steelDisplacementBbl: number | null;
  internalVolumeBbl: number | null;
  closedDisplacementBbl: number;
}

export function normalizeToolDiameters(
  input: ToolDiametersInput,
  field: string,
): ToolDiameters {
  const outerField = `${field}.outerDiameter`;
  const innerField = `${field}.innerDiameter`;
  const outerDiameter = positive(
    toInches(
      positive(input.outerDiameter, outerField),
      input.diameterUnit,
      outerField,
    ),
    outerField,
  );
  const innerDiameter =
    input.innerDiameter === null
      ? null
      : toInches(
          nonNegative(input.innerDiameter, innerField),
          input.diameterUnit,
          innerField,
        );
  if (innerDiameter !== null && innerDiameter >= outerDiameter) {
    throw new CalculationError(
      "out_of_range",
      innerField,
      "Inner diameter must be smaller than outer diameter.",
    );
  }
  return { outerDiameter, innerDiameter };
}

export function normalizeToolGeometry(
  input: ToolGeometryInput,
  field: string,
): ToolGeometry {
  const lengthField = `${field}.length`;
  return {
    ...normalizeToolDiameters(input, field),
    length: positive(
      toFeet(
        positive(input.length, lengthField),
        input.lengthUnit,
        lengthField,
      ),
      lengthField,
    ),
  };
}

export function displacementForGeometry({
  outerDiameter,
  innerDiameter,
  length,
}: ToolGeometry): DisplacementResult {
  const { VOLUME_FACTOR } = ENGINEERING_CONSTANTS;
  const closedCapacity = checked(
    outerDiameter ** 2 / VOLUME_FACTOR,
    "closedDisplacementCapacityBblPerFt",
  );
  const internalCapacity =
    innerDiameter === null
      ? null
      : checked(innerDiameter ** 2 / VOLUME_FACTOR, "internalCapacityBblPerFt");
  const steelCapacity =
    innerDiameter === null
      ? null
      : checked(
          ((outerDiameter - innerDiameter) * (outerDiameter + innerDiameter)) /
            VOLUME_FACTOR,
          "steelDisplacementCapacityBblPerFt",
        );
  return {
    steelDisplacementCapacityBblPerFt: steelCapacity,
    internalCapacityBblPerFt: internalCapacity,
    closedDisplacementCapacityBblPerFt: closedCapacity,
    steelDisplacementBbl:
      steelCapacity === null
        ? null
        : checked(steelCapacity * length, "steelDisplacementBbl"),
    internalVolumeBbl:
      internalCapacity === null
        ? null
        : checked(internalCapacity * length, "internalVolumeBbl"),
    closedDisplacementBbl: checked(
      closedCapacity * length,
      "closedDisplacementBbl",
    ),
  };
}

export function calculateDisplacement(
  input: ToolGeometryInput,
): DisplacementResult {
  return displacementForGeometry(normalizeToolGeometry(input, "tool"));
}
