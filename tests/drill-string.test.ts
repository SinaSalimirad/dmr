import { expect, test } from "bun:test";
import {
  changed,
  initialDraft,
  preview,
  syncChange,
} from "../apps/web/app/drill-string/_lib/operating";
import { createReportDateStore } from "../apps/web/lib/report-date-store";
import type {
  HydraulicsSnapshot,
  OperatingDraft,
} from "../packages/calculations/src";
import {
  hydraulicInputs,
  hydraulicRequest,
} from "../packages/validations/src/hydraulics.validation";

const section = {
  id: "z",
  section_type: "surface_casing" as const,
  top_md: 0,
  bottom_md: 1000,
  bore_diameter: 10,
  outer_diameter: null,
  linear_weight: null,
  grade: null,
};
const day: HydraulicsSnapshot = {
  revision: "a".repeat(64),
  sections: [
    section,
    { ...section, id: "a", section_type: "open_hole", bore_diameter: 8 },
  ],
  operating: {
    bit_depth: 900,
    total_depth: 1000,
    surface_return_md: 0,
    drill_pipe_od: 5,
    drill_pipe_id: 4,
    spp: null,
  },
  pumps: [],
  bha: [
    {
      id: "collar",
      geometry_mode: "simple",
      tool_type: "drill_collar",
      components: [],
      length: 400,
      outer_diameter: 6,
      inner_diameter: 3,
    },
  ],
};
function edit(inputs: Partial<OperatingDraft> = {}, snapshot = day) {
  return preview(
    { ...initialDraft(snapshot), inputs: { ...snapshot.operating, ...inputs } },
    snapshot,
    [],
  );
}
test("automatic pipe length, measured intervals and below-bit region without pumps or SPP", () => {
  const { string, rows, below } = edit();
  expect(string?.remainingDrillPipeLengthFt).toBe(500);
  expect(string?.totalInternalVolumeBbl).toBeCloseTo(11.2687, 6);
  expect(string?.totalSteelDisplacementBbl).toBeCloseTo(14.863027, 6);
  expect(string?.totalClosedDisplacementBbl).toBeCloseTo(26.131727, 6);
  expect(rows.map((r) => [r.name, r.topMD, r.bottomMD])).toEqual([
    ["Drill pipe", 0, 500],
    ["Drill collar", 500, 900],
  ]);
  expect(below).toBe(100);
});
test("validation and fractional parsing preserve independent results", () => {
  for (const bad of [
    { bit_depth: -1 },
    { total_depth: 899 },
    { surface_return_md: 901 },
    { surface_return_md: "" },
    { drill_pipe_od: 0 },
    { drill_pipe_id: 5 },
    { drill_pipe_id: -1 },
    { spp: -1 },
    { drill_pipe_od: "5.00001" },
  ])
    expect(edit(bad).change).toBeNull();
  expect(edit({ bit_depth: "-" }).string).toBeNull();
  expect(edit({ spp: "1." }).string).toEqual(edit().string);
  expect(
    edit({ drill_pipe_od: "6 1/2", drill_pipe_id: "4 3/4" }).change?.value,
  ).toMatchObject({ drill_pipe_od: 6.5, drill_pipe_id: 4.75 });
});
test("unknown ID and zero passage are different", () => {
  for (const id of ["", null, 6]) {
    const { string } = edit({ drill_pipe_id: id });
    expect(string?.totalInternalVolumeBbl).toBeNull();
    expect(string?.totalSteelDisplacementBbl).toBeNull();
    expect(string?.totalClosedDisplacementBbl).toBeCloseTo(26.131727);
  }
  const zero = edit({ drill_pipe_id: 0 });
  expect(zero.rows[0].internalVolumeBbl).toBe(0);
  expect(zero.report?.issues.some((i) => i.field === "passage")).toBe(true);
});
test("nonzero return clips the table without shortening the configured pipe", () => {
  const p = edit({ surface_return_md: 100 });
  expect(p.string?.remainingDrillPipeLengthFt).toBe(500);
  expect([p.pipe, p.bha, p.length]).toEqual([400, 400, 800]);
  const partial = edit({ bit_depth: 250 });
  expect(partial.string?.partiallyInserted).toBe(true);
  expect(partial.string?.remainingDrillPipeLengthFt).toBe(0);
  expect(partial.bha).toBe(250);
  expect(edit({ surface_return_md: 900 }).length).toBe(0);
});
test("clipping matches the remaining components by physical order even with equal OD", () => {
  const c = {
    id: "one",
    name: "Upper",
    length: 200,
    outer_diameter: 6,
    inner_diameter: 3,
  };
  const snapshot: HydraulicsSnapshot = {
    ...day,
    bha: [
      {
        ...day.bha[0],
        length: null,
        outer_diameter: null,
        inner_diameter: null,
        geometry_mode: "detailed",
        components: [c, { ...c, name: "Lower", id: "two" }],
      },
    ],
  };
  expect(edit({}, snapshot).rows).toHaveLength(3);
  expect(edit({ surface_return_md: 710 }, snapshot).rows[0].name).toBe(
    "Drill collar · Lower",
  );
});
test("legacy snapshots use the inner bore and operating edits only send operating inputs", () => {
  const { revision, ...inputs } = day;
  const stored = {
    ...inputs,
    sections: [
      { ...section, priority: 2 },
      {
        ...section,
        id: "a",
        section_type: "intermediate_casing",
        bore_diameter: 8,
        priority: 1,
      },
    ],
  };
  const snapshot = { ...hydraulicInputs.parse(stored), revision };
  expect(snapshot.sections[0]).toEqual(section);
  expect(stored.sections[0].priority).toBe(2);
  expect(changed(initialDraft(snapshot), snapshot)).toBe(false);
  const result = edit({ bit_depth: 850 }, snapshot);
  expect(result.report?.annularIntervals[0].boreDiameter).toBe(8);
  expect(result.change).toEqual({
    area: "operating",
    value: { ...day.operating, bit_depth: 850 },
  });
  const request = { revision, date: "2026-07-28", change: result.change };
  expect(hydraulicRequest.safeParse(request).success).toBe(true);
  expect(
    hydraulicRequest.safeParse({
      ...request,
      change: { ...result.change, priorities: [2, 1] },
    }).success,
  ).toBe(false);
});
test("sync requires confirmation and clean inputs and targets only the dated snapshot", () => {
  expect(syncChange(true, true)).toBeNull();
  expect(syncChange(false, false)).toBeNull();
  const change = syncChange(false, true);
  expect(change).toEqual({ area: "geometry" });
  expect(
    hydraulicRequest.safeParse({
      revision: day.revision,
      date: "2026-07-28",
      change,
    }).success,
  ).toBe(true);
});
test("drafts leave historical inputs untouched and cannot change dates on failed save", async () => {
  const before = structuredClone(day);
  const draft = {
    ...initialDraft(day),
    inputs: { ...day.operating, bit_depth: "" },
  };
  const store = createReportDateStore(() => {});
  store.initialize();
  store.request("2026-07-28");
  store.setGuard({
    dirty: changed(draft, day),
    busy: false,
    save: async () => false,
    discard: () => {},
  });
  store.request("2026-07-29");
  expect(store.snapshot().pending).toBe("2026-07-29");
  await store.resolve("save");
  expect(store.snapshot().date).toBe("2026-07-28");
  expect(day).toEqual(before);
});
