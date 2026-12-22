import type { StringInterval } from "./drill-string";
import { CalculationError } from "./errors";
import type { ResolvedGeometryInterval } from "./types";
import type { BoreInterval } from "./wellbore";

export function intersectGeometry(
  bore: readonly BoreInterval[],
  string: readonly StringInterval[],
  surfaceReturnMD: number,
  bitDepth: number,
): ResolvedGeometryInterval[] {
  const resolved: ResolvedGeometryInterval[] = [];
  let boreIndex = 0;
  let stringIndex = 0;
  let coveredThrough = surfaceReturnMD;

  while (
    boreIndex < bore.length &&
    stringIndex < string.length &&
    coveredThrough < bitDepth
  ) {
    const hole = bore[boreIndex];
    const tool = string[stringIndex];
    const topMD = Math.max(hole.topMD, tool.topMD);
    const bottomMD = Math.min(hole.bottomMD, tool.bottomMD, bitDepth);
    if (bottomMD > topMD) {
      if (topMD !== coveredThrough) {
        throw new CalculationError(
          "geometry_gap",
          "geometry",
          `Expected continuous geometry at ${coveredThrough} ft MD.`,
        );
      }
      if (hole.boreDiameter <= tool.outerDiameter) {
        throw new CalculationError(
          "insufficient_clearance",
          "geometry",
          `Tool OD must be smaller than bore diameter at ${topMD}–${bottomMD} ft MD.`,
        );
      }
      resolved.push({
        topMD,
        bottomMD,
        length: bottomMD - topMD,
        boreDiameter: hole.boreDiameter,
        outerDiameter: tool.outerDiameter,
        innerDiameter: tool.innerDiameter,
      });
      coveredThrough = bottomMD;
    }
    if (hole.bottomMD <= tool.bottomMD) boreIndex += 1;
    if (tool.bottomMD <= hole.bottomMD) stringIndex += 1;
  }
  if (coveredThrough !== bitDepth) {
    throw new CalculationError(
      "geometry_gap",
      "geometry",
      `Resolved geometry ends at ${coveredThrough} ft MD before the bit.`,
    );
  }
  return resolved;
}
