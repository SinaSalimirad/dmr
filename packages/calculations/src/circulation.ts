import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import {
  type AnnularVelocityResult,
  type AnnularVolumeResult,
  calculateAnnularVelocity,
  calculateAnnularVolume,
} from "./annulus";
import { calculateDrillString, type DrillStringResult } from "./drill-string";
import { checked, nonNegative, positive, sum } from "./errors";
import { intersectGeometry } from "./geometry-intersection";
import { calculatePumps, type PumpsResult } from "./pump";
import type { CirculationInput, ResolvedGeometryInterval } from "./types";
import { calculateWellbore, type WellboreResult } from "./wellbore";

export interface BottomsUpResult {
  status: "complete" | "incomplete" | "no_flow";
  minutes: number | null;
  hours: number | null;
  /** One entry per supplied pump, in input order. */
  pumpStrokes: (number | null)[];
}

export interface AnnularIntervalResult
  extends ResolvedGeometryInterval,
    AnnularVolumeResult {
  returnMinutes: number | null;
  velocity: AnnularVelocityResult | null;
}

export interface CirculationResult {
  status: "complete" | "incomplete";
  wellbore: WellboreResult;
  drillString: DrillStringResult;
  pumpSystem: PumpsResult;
  annularIntervals: AnnularIntervalResult[];
  totalAnnularVolumeBbl: number;
  bottomsUp: BottomsUpResult;
}

export function calculateBottomsUp(
  annularVolumeBbl: number,
  pumpSystem: PumpsResult,
): BottomsUpResult {
  const volume = nonNegative(annularVolumeBbl, "annularVolumeBbl");
  const { pumps, totalFlowRateGpm } = pumpSystem;
  if (totalFlowRateGpm === null || totalFlowRateGpm === 0) {
    return {
      status: totalFlowRateGpm === null ? "incomplete" : "no_flow",
      minutes: null,
      hours: null,
      pumpStrokes: pumps.map(() => null),
    };
  }

  const flow = positive(totalFlowRateGpm, "totalFlowRateGpm");
  const gallons = checked(
    volume * ENGINEERING_CONSTANTS.GALLONS_PER_BARREL,
    "annularVolumeGallons",
  );
  const minutes = checked(gallons / flow, "bottomsUp.minutes");
  return {
    status: "complete",
    minutes,
    hours: minutes / 60,
    pumpStrokes: pumps.map(({ spm }, index) => {
      if (spm === null) return null;
      if (spm === 0) return 0;
      return checked(minutes * spm, `bottomsUp.pumpStrokes[${index}]`);
    }),
  };
}

/** Assumes steady, incompressible flow, without losses or influx. */
export function calculateCirculation(
  input: CirculationInput,
): CirculationResult {
  const wellbore = calculateWellbore(input);
  const drillString = calculateDrillString(input);
  const pumpSystem = calculatePumps(input.pumps);

  return resolveCirculation(wellbore, drillString, pumpSystem);
}
export function resolveCirculation(
  wellbore: WellboreResult,
  drillString: DrillStringResult,
  pumpSystem: PumpsResult,
): CirculationResult {
  const { totalFlowRateGpm } = pumpSystem;
  const geometry = intersectGeometry(
    wellbore.intervals,
    drillString.intervals,
    wellbore.surfaceReturnMD,
    wellbore.bitDepth,
  );
  const annularIntervals = geometry.map((interval) => {
    const volume = calculateAnnularVolume(interval);
    return {
      ...interval,
      ...volume,
      returnMinutes: calculateBottomsUp(volume.annularVolumeBbl, pumpSystem)
        .minutes,
      velocity:
        totalFlowRateGpm === null
          ? null
          : calculateAnnularVelocity({
              ...interval,
              flowRate: totalFlowRateGpm,
            }),
    };
  });
  const totalAnnularVolumeBbl = sum(
    annularIntervals.map((interval) => interval.annularVolumeBbl),
    "totalAnnularVolumeBbl",
  );
  return {
    status:
      pumpSystem.status === "incomplete" ||
      drillString.totalInternalVolumeBbl === null
        ? "incomplete"
        : "complete",
    wellbore,
    drillString,
    pumpSystem,
    annularIntervals,
    totalAnnularVolumeBbl,
    bottomsUp: calculateBottomsUp(totalAnnularVolumeBbl, pumpSystem),
  };
}
