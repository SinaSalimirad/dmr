import type {
  HydraulicsSnapshot,
  StringInterval,
  ToolType,
} from "@dmr/calculations";
import { label } from "@/components/common/data-grid/grid";
export function toolName(type: ToolType) {
  return type === "mwd" || type === "lwd" ? type.toUpperCase() : label(type);
}
export type Interval = StringInterval & {
  id: string;
  name: string;
  type: ToolType;
  parentId?: string;
  componentName?: string;
};
export function identify(
  intervals: StringInterval[],
  bha: HydraulicsSnapshot["bha"],
): Interval[] {
  const sources = bha.flatMap((row) => {
    const type = row.tool_type;
    const name = toolName(type);
    return row.geometry_mode === "simple"
      ? [{ id: `tool-${row.id}`, name, type }]
      : row.components.map((c) => ({
          parentId: `tool-${row.id}`,
          componentName: c.name,
          id: JSON.stringify([row.id, c.id]),
          name: `${name} · ${c.name}`,
          type,
        }));
  });
  // The engine clips leading components only, anchoring the last one at the bit.
  const offset = sources.length - intervals.length;
  return intervals.map((part, i) => ({
    ...part,
    ...(part.kind === "drill_pipe"
      ? { id: "pipe", name: "Drill pipe", type: "drill_pipe" as const }
      : sources[offset + i]),
  }));
}
