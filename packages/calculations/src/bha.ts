import {
  calculateDisplacement,
  type DisplacementResult,
  normalizeToolGeometry,
} from "./displacement";
import { sum, sumKnown } from "./errors";
import type { BhaRow } from "./hydraulics";
import { toBhaInputs } from "./hydraulics-inputs";

type Part = Pick<
  DisplacementResult,
  "internalVolumeBbl" | "steelDisplacementBbl" | "closedDisplacementBbl"
> & { length: number };

export function bhaTotals(parts: readonly Part[]) {
  return {
    length: sum(
      parts.map((p) => p.length),
      "bha.length",
    ),
    internalVolumeBbl: sumKnown(
      parts.map((p) => p.internalVolumeBbl),
      "bha.internalVolumeBbl",
    ),
    steelDisplacementBbl: sumKnown(
      parts.map((p) => p.steelDisplacementBbl),
      "bha.steelDisplacementBbl",
    ),
    closedDisplacementBbl: sum(
      parts.map((p) => p.closedDisplacementBbl),
      "bha.closedDisplacementBbl",
    ),
  };
}

// Full configured tools, independent of the return reference and uniform pipe.
export function calculateBha(
  rows: readonly BhaRow[],
  bitDepth: number | null = null,
) {
  const tools = toBhaInputs(rows).map((tool, index) => {
    const row = rows[index];
    const inputs = tool.geometryMode === "simple" ? [tool] : tool.components;
    const parts = inputs.map((input, i) => {
      const output = calculateDisplacement(input);
      return {
        ...output,
        ...normalizeToolGeometry(input, "bha"),
        toolId: row.id,
        type: row.tool_type,
        component: row.components[i],
      };
    });
    return { id: row.id, parts, ...bhaTotals(parts) };
  });
  const totals = bhaTotals(tools);
  const top = bitDepth === null ? null : bitDepth - totals.length;
  let bottom = bitDepth ?? totals.length;
  const intervals = tools
    .flatMap((t) => t.parts)
    .reverse()
    .map((p) => {
      const bottomMD = bottom;
      bottom -= p.length;
      return { ...p, topMD: bottom, bottomMD };
    })
    .reverse();
  return { ...totals, top, bottom: bitDepth, tools, intervals };
}
