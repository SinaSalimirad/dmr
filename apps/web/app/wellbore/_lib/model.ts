import {
  calculateWellbore,
  type Section as Geometry,
  type HydraulicsSnapshot,
  toWellboreInputs,
} from "@dmr/calculations";
import { WELLBORE_SECTION_TYPE } from "@dmr/constants";
import { type Section, wellbore } from "@dmr/validations/wellbore";
import type { Column } from "@/components/common/data-grid/grid";

const open = (r: Section) => r.section_type === "open_hole";
export const columns: Column<Section>[] = [
  {
    id: "section_type",
    label: "Section type",
    options: WELLBORE_SECTION_TYPE,
    required: true,
  },
  { id: "top_md", label: "Top MD", unit: "ft", required: true },
  { id: "bottom_md", label: "Bottom MD", unit: "ft" },
  { id: "outer_diameter", label: "OD", unit: "in", disabled: open },
  { id: "bore_diameter", label: "Bore", unit: "in" },
  { id: "linear_weight", label: "Weight", unit: "lb/ft", disabled: open },
  { id: "grade", label: "Grade", disabled: open },
  { id: "section_size", label: "Section", unit: "in" },
  { id: "casing_size", label: "Casing", unit: "in" },
  { id: "section_td", label: "TD", unit: "ft" },
];
export function parse({ id, ...fields }: Section) {
  return wellbore.safeParse(fields);
}
export function numberOf(row: Section, key: keyof Section) {
  if (key === "id") return null;
  const result = wellbore.shape[key].safeParse(row[key]);
  return result.success && typeof result.data === "number" ? result.data : null;
}
export const fmt = (n: number | null | undefined) =>
  n == null ? "—" : n.toLocaleString("en-US", { maximumFractionDigits: 4 });
export function comparison(actual: number | null, plan: number | null) {
  if (actual === null || plan === null) return "Comparison unavailable";
  const delta = actual - plan;
  return delta === 0
    ? "On plan"
    : `${fmt(Math.abs(delta))} ft ${delta < 0 ? "shallower" : "deeper"}`;
}
export function preview(rows: Section[], snapshot?: HydraulicsSnapshot | null) {
  const errors = new Map<string, string>();
  const geometry: Geometry[] = [];
  const priorities = new Map(snapshot?.sections.map((s) => [s.id, s.priority]));
  for (const row of rows) {
    const result = parse(row);
    if (!result.success) {
      for (const issue of result.error.issues)
        errors.set(row.id + String(issue.path[0]), issue.message);
      continue;
    }
    const r = result.data;
    geometry.push({
      id: row.id,
      priority: priorities.get(row.id),
      section_type: r.section_type,
      top_md: r.top_md,
      bottom_md: r.bottom_md ?? null,
      bore_diameter: r.bore_diameter ?? null,
      outer_diameter: r.outer_diameter ?? null,
      linear_weight: r.linear_weight ?? null,
      grade: r.grade ?? null,
    });
  }
  const td = snapshot?.operating.total_depth ?? null;
  const bit = snapshot?.operating.bit_depth ?? null;
  const surface = snapshot?.operating.surface_return_md ?? 0;
  // Deepest installed casing/liner endpoint within the operating interval that
  // wins the engine's cased priority just above its shoe. Never use row order.
  const casing = geometry.filter(
    (r) =>
      r.section_type !== "open_hole" &&
      r.bottom_md !== null &&
      r.bore_diameter !== null,
  );
  const shoes = casing.flatMap((r) => {
    const md = r.bottom_md;
    if (md === null || md <= surface || (td !== null && md > td)) return [];
    const active = casing.filter(
      (s) =>
        s.top_md !== null &&
        s.top_md < md &&
        s.bottom_md !== null &&
        s.bottom_md >= md,
    );
    return active.some(
      (s) =>
        (s.priority ?? 0) > (r.priority ?? 0) ||
        ((s.priority ?? 0) === (r.priority ?? 0) &&
          s.bore_diameter !== r.bore_diameter),
    )
      ? []
      : [md];
  });
  const shoe = shoes.length ? Math.max(...shoes) : null;
  let volume: number | null = null;
  let warning = "";
  if (!errors.size && geometry.length && td !== null && bit !== null) {
    try {
      volume = calculateWellbore({
        sections: toWellboreInputs(geometry),
        totalDepth: td,
        bitDepth: bit,
        surfaceReturnMD: surface,
      }).holeVolumeToTotalDepthBbl;
    } catch (e) {
      warning = e instanceof Error ? e.message : "Check geometry.";
    }
  }
  return { geometry, errors, td, bit, shoe, volume, warning };
}
export function depthY(md: number, max: number, height: number) {
  return 36 + (max > 0 ? md / max : 0) * (height - 76);
}
