import { expect, test } from "bun:test";
import {
  changed,
  common,
  detailed,
  duplicate,
  pasteComponents,
  pasteTools,
  preview,
  reorder,
  simplified,
} from "../apps/web/app/bha/_lib/assembly";
import { history } from "../apps/web/components/common/data-grid/grid";
import {
  type BhaRow,
  calculateBha,
  type HydraulicsSnapshot,
  validateBha,
} from "../packages/calculations/src";

const simple: BhaRow = {
  id: "collar",
  tool_type: "drill_collar",
  geometry_mode: "simple",
  length: 400,
  outer_diameter: 6,
  inner_diameter: 3,
  components: [],
};
const upper = {
  id: "upper",
  name: "Upper collar",
  length: 250,
  outer_diameter: 6,
  inner_diameter: 3,
};
const lower = { ...upper, id: "lower", name: "Lower collar", length: 150 };
const tool: BhaRow = {
  ...simple,
  geometry_mode: "detailed",
  length: null,
  outer_diameter: null,
  inner_diameter: null,
  components: [upper, lower],
};
const day: HydraulicsSnapshot = {
  revision: "one",
  bha: [tool],
  operating: {
    total_depth: 1000,
    bit_depth: 900,
    drill_pipe_od: 5,
    drill_pipe_id: 4,
    spp: null,
    surface_return_md: 0,
  },
  pumps: [],
  sections: [
    {
      id: "bore",
      section_type: "open_hole",
      top_md: 0,
      bottom_md: 1000,
      bore_diameter: 10,
      outer_diameter: null,
      linear_weight: null,
      grade: null,
    },
  ],
};

test("simple and detailed configured totals exclude the 500 ft uniform pipe", () => {
  for (const row of [simple, tool]) {
    const { assembly: a, report } = preview([row], day, []);
    expect(report?.drillString?.remainingDrillPipeLengthFt).toBe(500);
    expect(a).toMatchObject({ length: 400, top: 500, bottom: 900 });
    expect(a?.internalVolumeBbl).toBeCloseTo(3.5);
    expect(a?.steelDisplacementBbl).toBeCloseTo(10.49);
    expect(a?.closedDisplacementBbl).toBeCloseTo(13.99);
    expect(
      Number(a?.internalVolumeBbl) + Number(a?.steelDisplacementBbl),
    ).toBeCloseTo(a?.closedDisplacementBbl ?? 0, 10);
  }
});
test("conversion preserves geometry and refuses implicit removal and mixed averages", () => {
  const expanded = detailed(simple);
  expect(expanded).toMatchObject({
    length: null,
    inner_diameter: null,
    outer_diameter: null,
  });
  expect(simplified(expanded).draft).toEqual(simple);
  expect(simplified(tool).draft).toEqual(simple);
  const mixed = [upper, { ...lower, outer_diameter: 7 }];
  expect(common(mixed, "outer_diameter")).toBe("Varies");
  const replacement = simplified({ ...tool, components: mixed });
  expect(replacement.uniform).toBe(false);
  expect(validateBha(replacement.draft).value).toBeNull();
  expect(() => pasteTools([tool], 0, 1, "Simple")).toThrow();
  expect(() => pasteTools([tool], 0, 2, "10")).toThrow();
  const stack = history<BhaRow>();
  stack.record(tool);
  expect(stack.undo(simple)).toBe(tool);
  expect(stack.redo(tool)).toBe(simple);
});
test("unknown ID propagates to totals while explicit zero blocks passage", () => {
  const unknown = {
    ...tool,
    components: [upper, { ...lower, inner_diameter: null }],
  };
  const a = calculateBha([unknown]);
  expect(a.internalVolumeBbl).toBeNull();
  expect(a.steelDisplacementBbl).toBeNull();
  expect(a.closedDisplacementBbl).toBeCloseTo(13.99);
  const solid = preview([{ ...simple, inner_diameter: 0 }], day, []);
  expect(solid.assembly?.internalVolumeBbl).toBe(0);
  expect(solid.report?.issues.some((i) => i.field === "passage")).toBe(true);
});
test("partial insertion clips only the submerged assembly", () => {
  const { submerged, assembly } = preview(
    [tool],
    { ...day, operating: { ...day.operating, surface_return_md: 700 } },
    [],
  );
  expect(assembly?.length).toBe(400);
  expect(submerged?.length).toBe(200);
  expect(submerged?.closedDisplacementBbl).toBeCloseTo(6.99);
  const relative = calculateBha([tool]);
  expect(relative.top).toBeNull();
  expect(relative.intervals[1].topMD).toBe(250);
});
test("physical reordering updates tool, component and annular boundaries", () => {
  const bit = { ...simple, id: "bit", length: 20, outer_diameter: 7 };
  const rows = reorder([bit, tool], 0, 1);
  const { assembly, report } = preview(rows, day, []);
  expect(assembly?.intervals.map((i) => i.topMD)).toEqual([480, 730, 880]);
  expect(report?.annularIntervals.at(-1)?.outerDiameter).toBe(7);
  const reversed = { ...tool, components: reorder(tool.components, 0, 1) };
  expect(calculateBha([reversed], 900).intervals[1].topMD).toBe(650);
  expect(tool.components[0]).toBe(upper);
});
test("new identities for duplicate tools and components, repeated IDs block saving", () => {
  const copy = duplicate(tool);
  expect(copy.components[0]).not.toBe(upper);
  expect(preview([tool, copy], day, []).valid).toBe(true);
  expect(preview([tool, tool], day, []).valid).toBe(false);
  expect(
    preview([{ ...tool, components: [upper, upper] }], day, []).valid,
  ).toBe(false);
});
test("paste parses fractions, preserves blank IDs and isolates dirty edits from saved history", () => {
  const before = structuredClone(day);
  const components = pasteComponents(tool, 0, 1, "250\t6 1/2\t4 3/4\n150\t6\t");
  const next = [{ ...tool, components }];
  expect(changed(next, day.bha)).toBe(true);
  const result = preview(next, day, []);
  expect(result.bha[0].components[0]).toMatchObject({
    outer_diameter: 6.5,
    inner_diameter: 4.75,
  });
  expect(result.bha[0].components[1].inner_diameter).toBeNull();
  expect(day).toEqual(before);
  expect(changed(day.bha, before.bha)).toBe(false);
  expect(() => pasteComponents(tool, 0, 2, "6.00001")).toThrow();
  const invalid = [{ ...simple, length: "1." }];
  expect(changed(invalid, [simple])).toBe(true);
  expect(preview(invalid, day, []).valid).toBe(false);
});
