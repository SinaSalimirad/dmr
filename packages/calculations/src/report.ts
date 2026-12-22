import { ENGINEERING_CONSTANTS } from "@dmr/constants";
import { resolveCirculation } from "./circulation";
import { calculateDrillString } from "./drill-string";
import { CalculationError, sumKnown } from "./errors";
import type { HydraulicsSnapshot } from "./hydraulics";
import { toCirculationInput } from "./hydraulics-inputs";
import { circulation, type PitReading, pitTotals } from "./mud";
import { calculatePumps } from "./pump";
import { toWellboreInputs } from "./section-inputs";
import { toCubicMetersPerSecond } from "./units";
import { calculateWellbore } from "./wellbore";

export function calculateReport(
  data: HydraulicsSnapshot,
  rows: readonly PitReading[],
) {
  const issues: { field: string; message: string; code: string }[] = [];
  function attempt<T>(calculate: () => T) {
    try {
      return calculate();
    } catch (e) {
      if (!(e instanceof CalculationError)) throw e;
      if (!issues.some((i) => i.field === e.field && i.message === e.message))
        issues.push({ field: e.field, message: e.message, code: e.code });
      return null;
    }
  }
  function missing(field: string, message: string) {
    issues.push({ field, message, code: "missing_input" });
  }
  const pits = attempt(() => pitTotals(rows));
  if (pits?.loop === null)
    missing("pits", "Save daily pit readings and confirm active pit routing.");
  const input = toCirculationInput({ ...data, sections: [] });
  const pumpSystem = attempt(() => calculatePumps(input.pumps));
  const q = pumpSystem?.totalFlowRateGpm ?? null;
  if (q === null)
    missing(
      "pumps",
      !data.pumps.length
        ? "Configure triplex pumps."
        : !input.pumps.length
          ? "Route a pump to this loop."
          : "Enter speed for each routed pump.",
    );
  const bitInput = { ...input, totalDepth: input.bitDepth };
  const drillString = attempt(() => calculateDrillString(bitInput));
  // Resolve the longer path once. If it fails below the bit, retry only
  // the circulating interval so missing TD data cannot suppress Bottoms Up.
  const full = attempt(() =>
    calculateWellbore({
      ...input,
      sections: toWellboreInputs(data.sections),
      bitDepth: input.bitDepth ?? input.totalDepth,
    }),
  );
  const bitDepth = input.bitDepth;
  const bore =
    bitDepth === null
      ? null
      : (full ??
        attempt(() =>
          calculateWellbore({
            ...bitInput,
            sections: toWellboreInputs(
              data.sections.filter(
                (s) => s.top_md === null || s.top_md < bitDepth,
              ),
            ),
          }),
        ));
  const path =
    bore && drillString
      ? attempt(() =>
          resolveCirculation(
            bore,
            drillString,
            pumpSystem ?? calculatePumps([]),
          ),
        )
      : null;
  const internal = drillString?.totalInternalVolumeBbl ?? null;
  if (drillString && internal === null)
    missing("innerDiameter", "Enter missing IDs to calculate internal volume.");
  const blocked = drillString?.intervals.some((i) => i.innerDiameter === 0);
  if (blocked)
    missing(
      "passage",
      "Zero ID. Verify a through-flow passage before using down time or TCT.",
    );
  const annulus = path?.totalAnnularVolumeBbl ?? null;
  const active = pits?.loop ?? null;
  const timing = (
    a: number | null,
    b: number | null,
    c: number | null,
    flow = q,
  ) =>
    attempt(() => circulation(a, b, c, flow)) ?? {
      volume: null,
      minutes: null,
    };
  const downFlow = blocked ? null : q;
  const bottomsUp = path?.bottomsUp ?? null;
  return {
    issues,
    pits,
    pumpSystem,
    drillString,
    bottomsUp,
    totalStrokes: bottomsUp
      ? attempt(() => sumKnown(bottomsUp.pumpStrokes, "strokes"))
      : null,
    flowBpm: q === null ? null : q / ENGINEERING_CONSTANTS.GALLONS_PER_BARREL,
    flowM3s: q === null ? null : toCubicMetersPerSecond(q),
    holeBit: bore?.holeVolumeToBitDepthBbl ?? null,
    holeTD: full?.holeVolumeToTotalDepthBbl ?? null,
    belowBit:
      full && bitDepth !== null
        ? full.holeVolumeToTotalDepthBbl - full.holeVolumeToBitDepthBbl
        : null,
    annularIntervals: path?.annularIntervals ?? [],
    totalAnnularVolumeBbl: annulus,
    down: timing(0, 0, internal, downFlow),
    inHole: timing(0, annulus, internal, downFlow),
    turnover: timing(active, 0, 0),
    tct: timing(active, annulus, internal, downFlow),
  };
}
