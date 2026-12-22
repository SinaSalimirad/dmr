import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import {
  CalculationError,
  checked,
  nonNegative,
  positive,
  sumKnown,
} from "./errors";
import type { TriplexPumpInput } from "./types";
import { toInches } from "./units";

export interface PumpResult {
  spm: number | null;
  theoreticalGallonsPerStroke: number;
  actualGallonsPerStroke: number;
  actualBarrelsPerStroke: number;
  flowRateGpm: number | null;
}

export interface PumpsResult {
  status: "complete" | "incomplete";
  pumps: PumpResult[];
  totalFlowRateGpm: number | null;
}

export function calculateTriplexPump(
  input: TriplexPumpInput,
  field = "pump",
): PumpResult {
  const linerField = `${field}.linerDiameter`;
  const strokeField = `${field}.strokeLength`;
  const efficiencyField = `${field}.efficiencyPercent`;
  const liner = positive(
    toInches(
      positive(input.linerDiameter, linerField),
      input.linerDiameterUnit,
      linerField,
    ),
    linerField,
  );
  const stroke = positive(
    toInches(
      positive(input.strokeLength, strokeField),
      input.strokeLengthUnit,
      strokeField,
    ),
    strokeField,
  );
  const efficiency = positive(input.efficiencyPercent, efficiencyField);
  if (efficiency > 100) {
    throw new CalculationError(
      "out_of_range",
      efficiencyField,
      "Efficiency cannot exceed 100 percent.",
    );
  }
  const spm =
    input.spm === null ? null : nonNegative(input.spm, `${field}.spm`);
  if (spm !== null && !Number.isSafeInteger(spm))
    throw new CalculationError(
      "out_of_range",
      `${field}.spm`,
      "Use whole strokes per minute.",
    );
  const theoreticalGallonsPerStroke = checked(
    (3 * Math.PI * liner ** 2 * stroke) /
      (4 * ENGINEERING_CONSTANTS.CUBIC_INCHES_PER_GALLON),
    `${field}.theoreticalGallonsPerStroke`,
  );
  const actualGallonsPerStroke = checked(
    theoreticalGallonsPerStroke * (efficiency / 100),
    `${field}.actualGallonsPerStroke`,
  );
  return {
    spm,
    theoreticalGallonsPerStroke,
    actualGallonsPerStroke,
    actualBarrelsPerStroke:
      actualGallonsPerStroke / ENGINEERING_CONSTANTS.GALLONS_PER_BARREL,
    flowRateGpm:
      spm === null
        ? null
        : checked(actualGallonsPerStroke * spm, `${field}.flowRateGpm`),
  };
}

export function calculatePumps(
  inputs: readonly TriplexPumpInput[],
): PumpsResult {
  const pumps = inputs.map((input, index) =>
    calculateTriplexPump(input, `pumps[${index}]`),
  );
  const totalFlowRateGpm =
    pumps.length === 0
      ? null
      : sumKnown(
          pumps.map((pump) => pump.flowRateGpm),
          "totalFlowRateGpm",
        );
  return {
    status: totalFlowRateGpm === null ? "incomplete" : "complete",
    pumps,
    totalFlowRateGpm,
  };
}
