import { expect, test } from "bun:test";
import { hasConflict } from "../apps/web/app/mud-pumps/_hooks/use-pump-editor";
import { phase } from "../apps/web/app/mud-pumps/_lib/motion";
import {
  changed,
  edit,
  insert,
  move,
  paste,
  preview,
  remove,
} from "../apps/web/app/mud-pumps/_lib/pumps";
import { history } from "../apps/web/components/common/data-grid/grid";
import { HydraulicConflict } from "../apps/web/hooks/use-hydraulics";
import {
  type HydraulicsSnapshot,
  type PumpDraft,
  validatePump,
} from "../packages/calculations/src";

const pump = {
  id: "main",
  model: "Demo triplex",
  liner_diameter: 6,
  stroke_length: 12,
  efficiency_percent: 90,
  spm: 100,
  routed: true,
};
const spare = { ...pump, id: "spare", spm: 0, routed: false };
const day: HydraulicsSnapshot = {
  pumps: [pump, spare],
  revision: "first",
  operating: {
    total_depth: 1000,
    bit_depth: 900,
    drill_pipe_od: 5,
    drill_pipe_id: 4,
    spp: null,
    surface_return_md: 0,
  },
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
  bha: [],
};
const evaluate = (rows: PumpDraft[]) => preview(rows, day, []);
const baseline = evaluate(day.pumps);
test("adding, duplicating, reordering and removing isolate saved rows", () => {
  const added = insert(day.pumps);
  expect(added.next.length).toBe(3);
  expect(evaluate(added.next).valid).toBeFalse();
  const { row, next } = insert(day.pumps, 0);
  expect(row.id).not.toBe(pump.id);
  expect(row).toMatchObject({ model: pump.model, spm: null, routed: false });
  expect(evaluate(next).report?.flowBpm).toEqual(baseline.report?.flowBpm);
  expect(move(next, 1, -1)[0].id).toBe(row.id);
  expect(remove(next, [pump.id, row.id])).toEqual([spare]);
  expect(day.pumps).toEqual([pump, spare]);
});
test("validation and atomic paste preserve fractional inputs and raw writes", () => {
  for (const patch of [
    { spm: -1 },
    { spm: 1.5 },
    { spm: 2147483648 },
    { liner_diameter: "6.125" },
    { stroke_length: 0 },
    { efficiency_percent: 101 },
    { efficiency_percent: 0 },
  ]) {
    expect(validatePump({ ...pump, ...patch }).value).toBeNull();
  }
  const rows = paste(
    day.pumps,
    0,
    0,
    "   Twin  \t6 1/2\t12\t90\t0\tOFF\nTwin\t6\t12\t90\t100\tTRUE",
  );
  expect(evaluate(rows).pumps[0]).toEqual({
    ...pump,
    model: "Twin",
    liner_diameter: 6.5,
    routed: false,
    spm: 0,
  });
  expect(() => paste(rows, 0, 4, "120\n-1")).toThrow();
  expect(() => paste(rows, 0, 5, "on\t0")).toThrow();
  expect(rows[0].spm).toBe("0");
  const stack = history<PumpDraft[]>();
  stack.record(day.pumps);
  expect(stack.undo(rows)).toEqual(day.pumps);
  expect(stack.redo(day.pumps)).toEqual(rows);
});
test("routing, unknown speed and stopped pumps stay distinct", () => {
  for (const [row, status] of [
    [pump, "Running"],
    [spare, "Standby"],
    [{ ...pump, spm: null }, "Missing SPM"],
    [{ ...pump, spm: 0 }, "Stopped"],
    [{ ...spare, spm: null }, "Off loop"],
    [{ ...spare, spm: -1 }, "Invalid"],
  ] as const) {
    expect(evaluate([row]).details[0].status).toBe(status);
  }
  const disconnected = evaluate(edit(day.pumps, 0, "routed", "false"));
  expect(disconnected.details[0].output?.flowRateGpm).toBeCloseTo(
    396.575073,
    5,
  );
  expect(disconnected.report?.flowBpm).toBeNull();
  expect(evaluate([{ ...pump, spm: 0 }]).report?.flowBpm).toBe(0);
  expect(evaluate([{ ...pump, spm: null }]).report?.flowBpm).toBeNull();
  expect(evaluate([pump, { ...spare, spm: null }]).report?.flowBpm).toBeCloseTo(
    9.442264,
    5,
  );
  const bad = evaluate([pump, { ...spare, routed: true, stroke_length: "" }]);
  expect(bad.report).toBeNull();
  expect(bad.details[0].output).toEqual(baseline.details[0].output);
});
test("preview respects speed, dimensions, efficiency and missing wellbore", () => {
  const twice = evaluate(edit(day.pumps, 0, "spm", "200"));
  expect(twice.report?.pumpSystem?.totalFlowRateGpm).toBeCloseTo(793.150146, 5);
  expect(twice.report?.bottomsUp?.minutes).toBeCloseTo(
    Number(baseline.report?.bottomsUp?.minutes) / 2,
    8,
  );
  expect(day.pumps[0].spm).toBe(100);
  for (const [patch, factor] of [
    [{ liner_diameter: 12 }, 4],
    [{ stroke_length: 24 }, 2],
  ] as const) {
    expect(
      evaluate([{ ...pump, ...patch }]).details[0].output
        ?.theoreticalGallonsPerStroke,
    ).toBeCloseTo(4.406389696 * factor, 7);
  }
  expect(
    evaluate([{ ...pump, efficiency_percent: 100 }]).details[0].output
      ?.actualGallonsPerStroke,
  ).toBeCloseTo(4.406389696, 7);
  const missing = preview(day.pumps, { ...day, sections: [] }, []);
  expect(missing.report?.bottomsUp).toBeNull();
  expect(missing.report?.flowBpm).toEqual(baseline.report?.flowBpm);
});
test("strokes stay keyed to differently sized running pumps after filtering and reordering", () => {
  const other = { ...pump, id: "second", liner_diameter: 4, spm: 50 };
  const rows = [pump, spare, other];
  const result = evaluate(move(rows, 2, -1));
  expect(result.strokes.has(spare.id)).toBeFalse();
  expect(result.strokes.get(other.id)).toBeCloseTo(
    Number(result.strokes.get(pump.id)) / 2,
    8,
  );
  expect(result.strokes).toEqual(evaluate(rows.reverse()).strokes);
  expect(result.report?.flowBpm).toBeGreaterThan(
    Number(baseline.report?.flowBpm),
  );
});
test("pistons stay inside the stroke and phases are separated by a third of a cycle", () => {
  for (let i = 0; i < 36; i++) {
    const angle = (i * Math.PI) / 18;
    const states = [0, 1, 2].map((j) => phase(angle, j));
    expect(states.every((p) => p.fraction >= 0 && p.fraction <= 1)).toBeTrue();
    expect(states[1].fraction).toBeCloseTo(
      phase(angle + (2 * Math.PI) / 3, 0).fraction,
    );
    expect(states.reduce((sum, p) => sum + p.fraction, 0)).toBeCloseTo(1.5);
  }
});
test("unsaved status compares validated values and preserves independently known displacement", () => {
  expect(
    changed(edit(day.pumps, 0, "liner_diameter", "6.00"), day.pumps),
  ).toBeFalse();
  expect(changed(edit(day.pumps, 0, "spm", ""), day.pumps)).toBeTrue();
  expect(changed(move(day.pumps, 0, 1), day.pumps)).toBeTrue();
  const invalid = evaluate(edit(day.pumps, 0, "spm", "1.5"));
  expect(invalid.details[0].output?.actualGallonsPerStroke).toBeCloseTo(
    3.965750726,
    7,
  );
  expect(invalid.details[0].output?.flowRateGpm).toBeNull();
  expect(invalid.valid).toBeFalse();
});

test("a server conflict or a newer revision blocks stale writes while transient errors allow retry", () => {
  expect(hasConflict("first", "first", new HydraulicConflict())).toBeTrue();
  expect(hasConflict("first", "second", null)).toBeTrue();
  expect(hasConflict("first", "first", new Error("Unavailable"))).toBeFalse();
});
