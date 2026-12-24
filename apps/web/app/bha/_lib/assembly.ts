import {
  type BhaDraft,
  type BhaRow,
  bhaTotals,
  type ComponentDraft,
  calculateBha,
  calculateReport,
  geometryModes,
  type HydraulicsSnapshot,
  type PitReading,
  toolTypes,
  validateBha,
} from "@dmr/calculations";
import { type Column, pasteRows } from "@/components/common/data-grid/grid";
import { newComponent, newId } from "@/components/common/hydraulics/drafts";

export { toolName } from "@/lib/string-intervals";
export const dimensions = [
  { id: "length", label: "Length", unit: "ft", required: true },
  { id: "outer_diameter", label: "OD", unit: "in", required: true },
  { id: "inner_diameter", label: "ID", unit: "in" },
] as const;
export const toolColumns: Column<BhaDraft>[] = [
  { id: "tool_type", label: "Tool type", options: toolTypes, required: true },
  {
    id: "geometry_mode",
    label: "Geometry",
    options: geometryModes,
    required: true,
  },
  ...dimensions.map((c) => ({
    ...c,
    disabled: (row: BhaDraft) => row.geometry_mode === "detailed",
  })),
];
export const componentColumns: Column<ComponentDraft>[] = [
  { id: "name", label: "Component name", required: true },
  ...dimensions,
];
export function reorder<T>(rows: T[], from: number, to: number) {
  if (
    from === to ||
    from < 0 ||
    to < 0 ||
    from >= rows.length ||
    to >= rows.length
  )
    return rows;
  const next = rows.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
export function duplicate<T extends BhaDraft | ComponentDraft>(row: T): T {
  const copy = { ...row, id: newId() };
  if ("components" in copy)
    copy.components = copy.components.map((c) => ({ ...c, id: newId() }));
  return copy;
}
export function detailed(row: BhaDraft): BhaDraft {
  if (row.geometry_mode === "detailed") return row;
  const { length, outer_diameter, inner_diameter } = row;
  return {
    ...row,
    geometry_mode: "detailed",
    length: null,
    outer_diameter: null,
    inner_diameter: null,
    components: [
      {
        ...newComponent(),
        length,
        outer_diameter,
        inner_diameter,
      },
    ],
  };
}
export function common(
  components: BhaRow["components"],
  key: "outer_diameter" | "inner_diameter",
) {
  const first = components[0]?.[key];
  return components.every((c) => c[key] === first) ? first : "Varies";
}
export function simplified(row: BhaDraft) {
  const { value } = validateBha(row);
  const od = value && common(value.components, "outer_diameter");
  const id = value && common(value.components, "inner_diameter");
  const uniform = !!value && od !== "Varies" && id !== "Varies";
  const draft: BhaDraft = {
    ...row,
    geometry_mode: "simple",
    components: [],
    length: value ? Number(calculateBha([value]).length.toFixed(4)) : null,
    outer_diameter: uniform ? od : null,
    inner_diameter: uniform ? id : null,
  };
  return { draft, uniform };
}
export function pasteTools(
  rows: BhaDraft[],
  start: number,
  left: number,
  text: string,
) {
  const singleCell = !/[\t\r\n]/.test(text.replace(/\r?\n$|\r$/, ""));
  return pasteRows(
    rows,
    toolColumns,
    start,
    left,
    text,
    (row) =>
      singleCell ? undefined : Object.values(validateBha(row).errors)[0],
    (row, { id }, value) => {
      if (id === "geometry_mode" && row.geometry_mode !== value) {
        if (value !== "detailed")
          throw Error(
            "Use the geometry selector to confirm removal of components.",
          );
        Object.assign(row, detailed(row));
      } else {
        if (
          row.geometry_mode === "detailed" &&
          id !== "tool_type" &&
          id !== "geometry_mode"
        )
          throw Error("Edit dimensions in the components table.");
        Object.assign(row, { [id]: value });
      }
    },
  );
}
export function pasteComponents(
  row: BhaDraft,
  start: number,
  left: number,
  text: string,
) {
  return pasteRows(
    row.components,
    componentColumns,
    start,
    left,
    text,
    (c) => Object.values(validateBha({ ...row, components: [c] }).errors)[0],
    (c, { id }, value) =>
      Object.assign(c, { [id]: id === "name" ? (value ?? "") : value }),
  );
}
export function preview(
  rows: BhaDraft[],
  snapshot: HydraulicsSnapshot,
  pits: readonly PitReading[],
) {
  const ids = new Set<string>();
  const checkedRows = rows.map((row) => {
    const { errors, value } = validateBha(row);
    for (const item of [row, ...row.components]) {
      if (ids.has(item.id))
        errors.identity =
          "Duplicate ID. Duplicate the affected row and remove the original.";
      ids.add(item.id);
    }
    return { errors, value };
  });
  const bha = checkedRows.flatMap((t) => (t.value ? [t.value] : []));
  const valid = checkedRows.every((t) => !Object.keys(t.errors).length);
  const assembly = valid
    ? calculateBha(bha, snapshot.operating.bit_depth)
    : null;
  const tools = checkedRows.map(({ errors, value }, i) => {
    const row = rows[i];
    const geometry =
      assembly?.tools[i] ?? (value ? calculateBha([value]).tools[0] : null);
    const parts = row.components.map((component, index) => {
      if (geometry) return geometry.parts[index];
      const checked = validateBha({ ...row, components: [component] }).value;
      return checked ? calculateBha([checked]).tools[0].parts[0] : null;
    });
    return { errors, value, geometry, parts };
  });
  const report = valid ? calculateReport({ ...snapshot, bha }, pits) : null;
  const string = report?.drillString;
  const submerged = string?.partiallyInserted
    ? bhaTotals(string.intervals.filter((i) => i.kind === "bha"))
    : null;
  return { tools, bha, valid, assembly, report, submerged };
}
export type Preview = ReturnType<typeof preview>;
export function changed(rows: BhaDraft[], saved: BhaRow[]) {
  return (
    rows.length !== saved.length ||
    rows.some((row, i) => {
      const next = validateBha(row).value;
      return (
        !next ||
        JSON.stringify(next) !== JSON.stringify(validateBha(saved[i]).value)
      );
    })
  );
}
