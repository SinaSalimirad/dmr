import { identify } from "@/lib/string-intervals";

export type { Interval } from "@/lib/string-intervals";

import {
  calculateReport,
  type HydraulicsSnapshot,
  type OperatingDraft,
  type PitReading,
  validateOperating,
} from "@dmr/calculations";

export type Draft = { inputs: OperatingDraft };

export function initialDraft(snapshot: HydraulicsSnapshot): Draft {
  return { inputs: snapshot.operating };
}

export function changed(draft: Draft, snapshot: HydraulicsSnapshot) {
  const { value } = validateOperating(draft.inputs);
  return (
    !value ||
    (Object.keys(value) as (keyof OperatingDraft)[]).some(
      (k) => value[k] !== snapshot.operating[k],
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
  const operating = value ?? previewInputs(draft.inputs, errors);
  const change = value ? { area: "operating" as const, value } : null;
  const report = operating
    ? calculateReport({ ...snapshot, operating }, pits)
    : null;
  const string = report?.drillString ?? null;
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
