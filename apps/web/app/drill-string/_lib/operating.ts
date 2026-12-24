import { identify } from "@/lib/string-intervals";

export type { Interval } from "@/lib/string-intervals";

import {
  CalculationError,
  calculateDrillString,
  calculateReport,
  type HydraulicsSnapshot,
  type OperatingDraft,
  type PitReading,
  toCirculationInput,
  validateOperating,
} from "@dmr/calculations";

export function initialDraft(snapshot: HydraulicsSnapshot) {
  return {
    inputs: snapshot.operating as OperatingDraft,
    priorities: snapshot.sections.map((s) => String(s.priority ?? 0)),
  };
}
export type Draft = ReturnType<typeof initialDraft>;
export function priority(raw: string) {
  const n = Number(raw);
  return /^[-+]?\d+$/.test(raw.trim()) && Number.isSafeInteger(n) ? n : null;
}
export function changed(draft: Draft, snapshot: HydraulicsSnapshot) {
  const { value } = validateOperating(draft.inputs);
  return (
    !value ||
    (Object.keys(value) as (keyof OperatingDraft)[]).some(
      (k) => value[k] !== snapshot.operating[k],
    ) ||
    draft.priorities.some(
      (v, i) => priority(v) !== (snapshot.sections[i].priority ?? 0),
    )
  );
}
export function syncChange(dirty: boolean, confirmed: boolean) {
  return confirmed && !dirty ? { area: "geometry" as const } : null;
}
function previewInputs(draft: OperatingDraft, errors: Record<string, string>) {
  // Invalid optional fields are unavailable, never replaced with the saved value.
  const partial = { ...draft };
  for (const key of Object.keys(errors) as (keyof OperatingDraft)[])
    partial[key] = null;
  if (errors.drill_pipe_od) partial.drill_pipe_id = null;
  return validateOperating(partial).value;
}
export function preview(
  draft: Draft,
  snapshot: HydraulicsSnapshot,
  pits: readonly PitReading[],
) {
  const { errors, value } = validateOperating(draft.inputs);
  const priorities = draft.priorities.map(priority);
  const validPriorities = priorities.every((n) => n !== null);
  const operating = value ?? previewInputs(draft.inputs, errors);
  const change =
    value && validPriorities
      ? { area: "operating" as const, value, priorities }
      : null;
  const report =
    operating && validPriorities
      ? calculateReport(
          {
            ...snapshot,
            operating,
            sections: snapshot.sections.map((s, i) => ({
              ...s,
              priority: priorities[i],
            })),
          },
          pits,
        )
      : null;
  // Section priorities affect the annulus, not the string.
  let string = report?.drillString ?? null;
  if (operating && !validPriorities) {
    try {
      const input = toCirculationInput({
        ...snapshot,
        operating,
        sections: [],
      });
      string = calculateDrillString({ ...input, totalDepth: input.bitDepth });
    } catch (error) {
      if (!(error instanceof CalculationError)) throw error;
    }
  }
  const rows = identify(string?.intervals ?? [], snapshot.bha);
  const pipe = rows.find((r) => r.kind === "drill_pipe")?.length ?? 0;
  const bha = rows
    .filter((r) => r.kind === "bha")
    .reduce((n, r) => n + r.length, 0);
  const bit = operating?.bit_depth ?? null;
  const td = operating?.total_depth ?? null;
  const below = bit !== null && td !== null ? td - bit : null;
  return {
    errors,
    priorities,
    change,
    operating,
    report,
    string,
    rows,
    pipe,
    bha,
    length: string ? pipe + bha : null,
    bit,
    td,
    below,
  };
}
export type Preview = ReturnType<typeof preview>;
