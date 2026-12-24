import { bhaTotals } from "@dmr/calculations";
import { fmt } from "@/lib/engineering-format";
import { type Interval, toolName } from "@/lib/string-intervals";

export type IntervalRow = Pick<
  Interval,
  | "id"
  | "parentId"
  | "componentName"
  | "kind"
  | "type"
  | "name"
  | "topMD"
  | "bottomMD"
> &
  ReturnType<typeof bhaTotals> & {
    outerDiameter: number | "Varies";
    innerDiameter: number | null | "Varies";
    children?: Interval[];
  };

function diameter<K extends "innerDiameter" | "outerDiameter">(
  parts: Interval[],
  key: K,
): Interval[K] | "Varies" {
  return parts.every((p) => p[key] === parts[0][key])
    ? parts[0][key]
    : "Varies";
}

// The engine has already clipped each part to the return-to-bit interval.
export function groupIntervals(rows: Interval[]): IntervalRow[] {
  const groups = new Map<string, Interval[]>();
  for (const row of rows) {
    const id = row.parentId ?? row.id;
    const group = groups.get(id);
    if (group) group.push(row);
    else groups.set(id, [row]);
  }
  return Array.from(groups, ([id, parts]) => {
    const first = parts[0];
    if (!first.parentId) return first;
    return {
      id,
      name: toolName(first.type),
      type: first.type,
      kind: first.kind,
      topMD: first.topMD,
      bottomMD: parts[parts.length - 1].bottomMD,
      outerDiameter: diameter(parts, "outerDiameter"),
      innerDiameter: diameter(parts, "innerDiameter"),
      ...bhaTotals(parts),
      children: parts,
    };
  });
}

export const measures = [
  ["topMD", "Top MD", "ft"],
  ["bottomMD", "Bottom MD", "ft"],
  ["length", "Length", "ft"],
  ["outerDiameter", "OD", "in"],
  ["innerDiameter", "ID", "in"],
  ["internalVolumeBbl", "Internal volume", "bbl"],
  ["steelDisplacementBbl", "Steel displacement", "bbl"],
  ["closedDisplacementBbl", "Closed displacement", "bbl"],
] as const;
export function display(value: number | null | "Varies", unit: string) {
  return value === "Varies" ? value : fmt(value, 4, unit === "bbl" ? 4 : 0);
}
