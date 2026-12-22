import type { BhaRow, HydraulicsSnapshot, PumpRow } from "./hydraulics";
import { toWellboreInputs } from "./section-inputs";
import type { BhaInput, CirculationInput, TriplexPumpInput } from "./types";

export function toBhaInputs(rows: readonly BhaRow[]): BhaInput[] {
  return rows.map((row, sortNumber) =>
    row.geometry_mode === "simple"
      ? {
          geometryMode: "simple",
          sortNumber,
          length: row.length,
          outerDiameter: row.outer_diameter,
          innerDiameter: row.inner_diameter,
        }
      : {
          geometryMode: "detailed",
          sortNumber,
          components: row.components.map((component, sortNumber) => ({
            sortNumber,
            length: component.length,
            outerDiameter: component.outer_diameter,
            innerDiameter: component.inner_diameter,
          })),
        },
  );
}

export function toPumpInputs(rows: readonly PumpRow[]): TriplexPumpInput[] {
  return rows.map((row) => ({
    strokeLength: row.stroke_length,
    linerDiameter: row.liner_diameter,
    efficiencyPercent: row.efficiency_percent,
    spm: row.spm,
  }));
}

export function toCirculationInput(
  snapshot: HydraulicsSnapshot,
  priorities?: ReadonlyMap<string, number>,
): CirculationInput {
  const { operating } = snapshot;
  return {
    bitDepth: operating.bit_depth,
    totalDepth: operating.total_depth,
    surfaceReturnMD: operating.surface_return_md,
    depthUnit: "ft",
    sections: toWellboreInputs(snapshot.sections, priorities),
    bha: toBhaInputs(snapshot.bha),
    drillPipe:
      operating.drill_pipe_od === null
        ? undefined
        : {
            outerDiameter: operating.drill_pipe_od,
            innerDiameter: operating.drill_pipe_id,
          },
    pumps: toPumpInputs(snapshot.pumps.filter((p) => p.routed)),
  };
}
