import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import { CalculationError, checked, nonNegative, positive } from "./errors";
import type { DiameterUnit, FlowUnit, LengthUnit } from "./types";
import {
  toCubicMetersPerSecond,
  toFeet,
  toGpm,
  toInches,
  toMeters,
} from "./units";

export interface AnnularDiametersInput {
  boreDiameter: number;
  outerDiameter: number;
  diameterUnit?: DiameterUnit;
}

export interface AnnularVolumeInput extends AnnularDiametersInput {
  length: number;
  lengthUnit?: LengthUnit;
}

export interface AnnularVolumeResult {
  annularAreaSquareInches: number;
  annularCapacityBblPerFt: number;
  annularVolumeBbl: number;
}

export interface AnnularVelocityInput extends AnnularDiametersInput {
  flowRate: number;
  flowUnit?: FlowUnit;
}

export interface AnnularVelocityResult {
  annularVelocityFtPerMin: number;
  annularVelocityMPerSecond: number;
}

function squaredClearance(boreDiameter: number, outerDiameter: number): number {
  positive(boreDiameter, "boreDiameter");
  positive(outerDiameter, "outerDiameter");
  if (boreDiameter <= outerDiameter) {
    throw new CalculationError(
      "insufficient_clearance",
      "boreDiameter",
      "Bore diameter must be greater than tool OD.",
    );
  }
  return checked(
    (boreDiameter - outerDiameter) * (boreDiameter + outerDiameter),
    "squaredClearance",
  );
}

export function calculateAnnularVolume(
  input: AnnularVolumeInput,
): AnnularVolumeResult {
  const annularSquareDifference = squaredClearance(
    toInches(
      positive(input.boreDiameter, "boreDiameter"),
      input.diameterUnit,
      "boreDiameter",
    ),
    toInches(
      positive(input.outerDiameter, "outerDiameter"),
      input.diameterUnit,
      "outerDiameter",
    ),
  );
  const length = positive(
    toFeet(positive(input.length, "length"), input.lengthUnit),
    "length",
  );
  const annularCapacityBblPerFt =
    annularSquareDifference / ENGINEERING_CONSTANTS.VOLUME_FACTOR;
  return {
    annularAreaSquareInches: (Math.PI / 4) * annularSquareDifference,
    annularCapacityBblPerFt,
    annularVolumeBbl: checked(
      annularCapacityBblPerFt * length,
      "annularVolumeBbl",
    ),
  };
}

export function calculateAnnularVelocity(
  input: AnnularVelocityInput,
): AnnularVelocityResult {
  const flow = nonNegative(input.flowRate, "flowRate");
  const boreDiameter = positive(input.boreDiameter, "boreDiameter");
  const outerDiameter = positive(input.outerDiameter, "outerDiameter");
  const fieldClearance = squaredClearance(
    toInches(boreDiameter, input.diameterUnit, "boreDiameter"),
    toInches(outerDiameter, input.diameterUnit, "outerDiameter"),
  );
  const squareMeters =
    (Math.PI / 4) *
    squaredClearance(
      toMeters(boreDiameter, input.diameterUnit),
      toMeters(outerDiameter, input.diameterUnit),
    );
  return {
    annularVelocityFtPerMin: checked(
      (ENGINEERING_CONSTANTS.ANNULAR_VELOCITY_FACTOR *
        toGpm(flow, input.flowUnit)) /
        fieldClearance,
      "annularVelocityFtPerMin",
    ),
    annularVelocityMPerSecond: checked(
      toCubicMetersPerSecond(flow, input.flowUnit) / squareMeters,
      "annularVelocityMPerSecond",
    ),
  };
}
