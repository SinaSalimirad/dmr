import { expect, test } from "bun:test";
import {
  CalculationError,
  calculateDrillString,
  calculatePumps,
  calculateReport,
  calculateTriplexPump,
  type HydraulicsSnapshot,
  pitTotals,
  tank,
} from "../src";

const pit = {
  status: "active",
  in_loop: true,
  volume: 180,
  pit_capacity: 400,
  mud_weight: 72,
} as const;
const section = {
  id: "1",
  section_type: "open_hole",
  top_md: 0,
  bottom_md: 900,
  bore_diameter: 10,
  linear_weight: null,
  grade: null,
  outer_diameter: null,
};
const pump = {
  id: "pump",
  model: null,
  spm: 100,
  stroke_length: 12,
  liner_diameter: 6,
  efficiency_percent: 90,
  routed: true,
};
const day: HydraulicsSnapshot = {
  revision: "a",
  sections: [section],
  operating: {
    bit_depth: 900,
    total_depth: 1000,
    surface_return_md: 0,
    drill_pipe_od: 5,
    drill_pipe_id: 4,
    spp: null,
  },
  bha: [],
  pumps: [pump],
};
test("only measured active pits on this loop count", () => {
  expect(pitTotals([]).loop).toBeNull();
  expect(pitTotals([{ ...pit, volume: 0 }]).loop).toBe(0);
  expect(pitTotals([{ ...pit, in_loop: null }]).loop).toBeNull();
  expect(
    pitTotals([
      pit,
      { ...pit, status: "reserve" },
      { ...pit, status: "not_mud" },
      { ...pit, in_loop: false },
    ]),
  ).toEqual({ active: 360, reserve: 180, other: 180, loop: 180 });
  for (const args of [
    [0, 0],
    [2, 1],
    [-1, 1],
    [1, Infinity],
  ])
    expect(() => tank(args[0], args[1], null)).toThrow(CalculationError);
  expect(() => tank(1, 1, 0)).toThrow(CalculationError);
});
test("below-bit gap and planned-only section leave the loop intact", () => {
  const r = calculateReport(
    {
      ...day,
      sections: [
        section,
        {
          ...section,
          id: "planned",
          top_md: null,
          bottom_md: null,
          bore_diameter: null,
        },
      ],
    },
    [pit],
  );
  expect(r.holeTD).toBeNull();
  expect(r.issues[0].code).toBe("geometry_gap");
  expect(r.bottomsUp?.status).toBe("complete");
  expect(r.totalStrokes).toBeCloseTo(Number(r.bottomsUp?.minutes) * 100, 9);
  expect(r.tct.minutes).toBeCloseTo(
    Number(r.turnover.minutes) +
      Number(r.down.minutes) +
      Number(r.bottomsUp?.minutes),
    9,
  );
  expect(
    calculateReport(day, [pit, { ...pit, status: "reserve" }]).tct,
  ).toEqual(r.tct);
  expect(calculateReport(day, []).tct.minutes).toBeNull();
});
test("no equipment, off-loop, unknown and stopped", () => {
  expect(calculatePumps([]).totalFlowRateGpm).toBeNull();
  for (const p of [
    { ...pump, routed: false },
    { ...pump, spm: null },
  ])
    expect(
      calculateReport({ ...day, pumps: [p] }, [pit]).bottomsUp?.status,
    ).toBe("incomplete");
  const r = calculateReport({ ...day, pumps: [{ ...pump, spm: 0 }] }, [pit]);
  expect(r.bottomsUp?.status).toBe("no_flow");
  expect(r.annularIntervals[0].velocity?.annularVelocityFtPerMin).toBe(0);
  expect(r.tct.volume).toBeGreaterThan(180);
  expect(r.tct.minutes).toBeNull();
});
test("missing pipe, duplicate order and overflow", () => {
  const b = {
    geometryMode: "simple",
    sortNumber: 0,
    length: 100,
    outerDiameter: 6,
    innerDiameter: null,
  } as const;
  for (const bha of [[b], [b, b]])
    expect(() =>
      calculateDrillString({ bitDepth: 900, totalDepth: 900, bha }),
    ).toThrow(CalculationError);
  for (const spm of [1.01, 100])
    expect(() =>
      calculateTriplexPump({
        linerDiameter: spm === 100 ? 1e200 : 6,
        strokeLength: 12,
        efficiencyPercent: 90,
        spm,
      }),
    ).toThrow(CalculationError);
});
test("independent volumes survive missing depth or invalid equipment", () => {
  const r = calculateReport(
    {
      ...day,
      operating: { ...day.operating, bit_depth: null, total_depth: 900 },
    },
    [pit],
  );
  expect(r.holeTD).toBeCloseTo(90000 / 1029.4, 8);
  expect(r.holeBit).toBeNull();
  expect(r.belowBit).toBeNull();
  const badPump = calculateReport(
    { ...day, pumps: [{ ...pump, efficiency_percent: 101 }] },
    [pit],
  );
  expect(badPump.tct.volume).toBeGreaterThan(180);
  expect(badPump.tct.minutes).toBeNull();
});
test("zero ID preserves geometry and flags the flow restriction", () => {
  const r = calculateReport(
    { ...day, operating: { ...day.operating, drill_pipe_id: 0 } },
    [pit],
  );
  expect(r.down.volume).toBe(0);
  expect(r.tct.minutes).toBeNull();
  expect(r.issues.some((i) => i.field === "passage")).toBe(true);
});
