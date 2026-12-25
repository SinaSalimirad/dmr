import {
  calculateReport,
  calculateTriplexPump,
  type HydraulicsSnapshot,
  type PitReading,
  type PumpDraft,
  toPumpInputs,
  validatePump,
} from "@dmr/calculations";
import { type Column, pasteRows } from "@/components/common/data-grid/grid";
import { newPump } from "@/components/common/hydraulics/drafts";

export const columns: Column<PumpDraft>[] = [
  { id: "model", label: "Pump model" },
  { id: "liner_diameter", label: "Liner", unit: "in", required: true },
  { id: "stroke_length", label: "Stroke", unit: "in", required: true },
  { id: "efficiency_percent", label: "Efficiency", unit: "%", required: true },
  { id: "spm", label: "Speed", unit: "spm" },
  {
    id: "routed",
    label: "On loop",
    required: true,
    options: ["true", "false", "on", "off", "1", "0"],
  },
];
function update(row: PumpDraft, key: keyof PumpDraft, value: string | null) {
  if (key === "routed") row.routed = ["true", "on", "1"].includes(value ?? "");
  else if (key !== "id") row[key] = value?.trim() || null;
}
export function edit(
  rows: PumpDraft[],
  index: number,
  key: keyof PumpDraft,
  value: string | null,
) {
  const row = { ...rows[index] };
  update(row, key, value);
  return rows.map((p, i) => (i === index ? row : p));
}
export function paste(
  rows: PumpDraft[],
  index: number,
  col: number,
  text: string,
) {
  return pasteRows(
    rows,
    columns,
    index,
    col,
    text,
    (row) => Object.values(validatePump(row).errors)[0],
    (row, column, value) => update(row, column.id, value),
  );
}
export function insert(rows: PumpDraft[], source?: number) {
  const fresh = newPump();
  const row =
    source === undefined
      ? fresh
      : { ...rows[source], id: fresh.id, routed: false, spm: null };
  const next = rows.slice();
  next.splice(source === undefined ? rows.length : source + 1, 0, row);
  return { next, row };
}
export function move(rows: PumpDraft[], index: number, offset: number) {
  const next = rows.slice();
  if (index + offset < 0 || index + offset >= rows.length) return rows;
  next.splice(index + offset, 0, ...next.splice(index, 1));
  return next;
}
export function remove(rows: PumpDraft[], ids: string[]) {
  const selected = new Set(ids);
  return rows.filter((r) => !selected.has(r.id));
}
export function numberLabel(index: number) {
  return `Pump ${String(index + 1).padStart(2, "0")}`;
}
function inspect(row: PumpDraft, index: number) {
  const { value, errors } = validatePump(row);
  // Invalid speed does not affect displacement per stroke.
  const physical =
    value ??
    validatePump({ ...row, model: null, spm: errors.spm ? null : row.spm })
      .value;
  const output = physical
    ? calculateTriplexPump(toPumpInputs([physical])[0])
    : null;
  const status = !value
    ? "Invalid"
    : !value.routed
      ? value.spm === 0
        ? "Standby"
        : "Off loop"
      : value.spm === null
        ? "Missing SPM"
        : value.spm === 0
          ? "Stopped"
          : "Running";
  return {
    row,
    value,
    errors,
    physical,
    status,
    output,
    index,
    name: row.model?.trim() || numberLabel(index),
  };
}
export function preview(
  rows: PumpDraft[],
  snapshot: HydraulicsSnapshot,
  pits: readonly PitReading[],
) {
  const details = rows.map(inspect);
  const pumps = details.flatMap((p) => (p.value ? [p.value] : []));
  const routed = details.filter((p) => p.row.routed);
  const report = routed.some((p) => !p.value)
    ? null
    : calculateReport({ ...snapshot, pumps }, pits);
  const total = report?.pumpSystem?.totalFlowRateGpm ?? null;
  const contributions = details.map((pump) => {
    const flow = pump.row.routed
      ? pump.value
        ? (pump.output?.flowRateGpm ?? null)
        : null
      : 0;
    const percent =
      total !== null && total > 0 && flow !== null
        ? (flow / total) * 100
        : null;
    return { pump, flow, percent };
  });
  const strokes = new Map(
    routed.map((p, i) => [p.row.id, report?.bottomsUp?.pumpStrokes[i]]),
  );
  return {
    details,
    total,
    contributions,
    routed,
    report,
    strokes,
    valid: pumps.length === rows.length,
    pumps,
  };
}
export type Preview = ReturnType<typeof preview>;
export type Pump = Preview["details"][number];

export function changed(rows: PumpDraft[], saved: HydraulicsSnapshot["pumps"]) {
  return (
    rows.length !== saved.length ||
    rows.some((row, index) => {
      const before = saved[index];
      if (row.id !== before.id) return true;
      const { value } = validatePump(row);
      return !value || columns.some(({ id }) => value[id] !== before[id]);
    })
  );
}
