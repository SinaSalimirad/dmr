import { describe, expect, test } from "bun:test";
import {
  CalculationError,
  type CirculationInput,
  calculateAnnularVelocity,
  calculateAnnularVolume,
  calculateBottomsUp,
  calculateCirculation,
  calculateDisplacement,
  calculateDrillString,
  calculatePumps,
  calculateTriplexPump,
  calculateWellbore,
  circulation,
  type TriplexPumpInput,
  tank,
} from "../src/index";

const pump: TriplexPumpInput = {
  linerDiameter: 6,
  strokeLength: 12,
  efficiencyPercent: 90,
  spm: 100,
};
const pipe = { outerDiameter: 5, innerDiameter: 4 };
const tool = { outerDiameter: 6, innerDiameter: 3, length: 400, sortNumber: 0 };
const fixture: CirculationInput = {
  surfaceReturnMD: 0,
  bitDepth: 900,
  totalDepth: 1000,
  sections: [
    { topMD: 0, bottomMD: 600, boreDiameter: 10, kind: "cased" },
    { topMD: 600, bottomMD: 1000, boreDiameter: 8, kind: "open_hole" },
  ],
  drillPipe: pipe,
  bha: [{ ...tool, geometryMode: "simple" }],
  pumps: [pump],
};
const close = (x: number | null | undefined, target: number) => {
  expect(x).toBeNumber();
  expect(x as number).toBeCloseTo(target, 8);
};
describe("triplex and steady circulation", () => {
  test("stroke displacement and effective rate", () => {
    const p = calculateTriplexPump(pump);
    close(p.theoreticalGallonsPerStroke, 4.406389695944125);
    close(p.actualGallonsPerStroke, 3.965750726349713);
    close(p.flowRateGpm, 396.5750726349713);
  });
  test("metric pump input", () => {
    close(
      calculateTriplexPump({
        ...pump,
        linerDiameter: 152.4,
        strokeLength: 304.8,
        linerDiameterUnit: "mm",
        strokeLengthUnit: "mm",
      }).flowRateGpm,
      396.5750726349713,
    );
  });
  test("missing speed cannot become zero or a partial total", () => {
    const ps = calculatePumps([pump, { ...pump, spm: null }]);
    expect(ps.totalFlowRateGpm).toBeNull();
    expect(calculateBottomsUp(25, ps).status).toBe("incomplete");
  });
  test("stopped pump", () => {
    const ps = calculatePumps([{ ...pump, spm: 0 }]);
    expect(ps.totalFlowRateGpm).toBe(0);
    expect(calculateBottomsUp(25, ps)).toMatchObject({
      status: "no_flow",
      minutes: null,
      hours: null,
    });
  });
  test("different pumps share time, not stroke displacement", () => {
    const ps = calculatePumps([
      pump,
      { ...pump, spm: 50, efficiencyPercent: 80 },
      { ...pump, spm: 0 },
    ]);
    const q = 396.5750726349713 + 176.255587837765;
    close(ps.totalFlowRateGpm, q);
    const b = calculateBottomsUp(50, ps);
    close(b.minutes, 2100 / q);
    close(b.hours, 35 / q);
    close(b.pumpStrokes[0], 210000 / q);
    close(b.pumpStrokes[1], 105000 / q);
    expect(b.pumpStrokes[2]).toBe(0);
  });
  for (const bad of [
    { spm: -1 },
    { efficiencyPercent: 0 },
    { efficiencyPercent: 101 },
    { linerDiameter: 0 },
    { strokeLength: NaN },
    { spm: Infinity },
  ]) {
    test(`reject ${Object.entries(bad).flat().join("=")}`, () => {
      expect(() => calculateTriplexPump({ ...pump, ...bad })).toThrow(
        CalculationError,
      );
    });
  }
});
describe("geometry and displacement", () => {
  test("closed = steel + internal, including capacities", () => {
    const d = calculateDisplacement({ ...pipe, length: 100 });
    close(d.internalCapacityBblPerFt, 16 / 1029.4);
    close(d.steelDisplacementCapacityBblPerFt, 9 / 1029.4);
    close(d.closedDisplacementCapacityBblPerFt, 25 / 1029.4);
    close(d.steelDisplacementBbl, 900 / 1029.4);
    close(d.internalVolumeBbl, 1600 / 1029.4);
    close(d.closedDisplacementBbl, 2500 / 1029.4);
  });
  test("unknown ID preserves closed displacement", () => {
    const d = calculateDisplacement({ ...tool, innerDiameter: null });
    expect(d.internalVolumeBbl).toBeNull();
    expect(d.steelDisplacementBbl).toBeNull();
    close(d.closedDisplacementBbl, 14400 / 1029.4);
  });
  test("explicit zero ID", () => {
    expect(
      calculateDisplacement({ ...tool, innerDiameter: 0 }).internalVolumeBbl,
    ).toBe(0);
  });
  test("ID cannot equal OD", () => {
    expect(() => calculateDisplacement({ ...tool, innerDiameter: 6 })).toThrow(
      CalculationError,
    );
  });
  test("bit and TD are different endpoints", () => {
    const w = calculateWellbore(fixture);
    close(w.holeVolumeToBitDepthBbl, 79200 / 1029.4);
    close(w.holeVolumeToTotalDepthBbl, 85600 / 1029.4);
  });
  test("reject bit past TD", () => {
    expect(() => calculateWellbore({ ...fixture, bitDepth: 1001 })).toThrow(
      CalculationError,
    );
  });
  test("reject missing coverage", () => {
    expect(() =>
      calculateWellbore({ ...fixture, sections: fixture.sections.slice(1) }),
    ).toThrow(CalculationError);
  });
  test("nested casing uses the smallest ID regardless of order and merges across the outer shoe", () => {
    const [outer, hole] = fixture.sections;
    const inner = { ...outer, boreDiameter: 9, outerDiameter: 10 };
    const sections = [
      { ...outer, bottomMD: 300 },
      inner,
      { ...hole, topMD: 0 },
    ];
    const result = calculateWellbore({ ...fixture, sections });
    expect(
      result.intervals.map((i) => [i.topMD, i.bottomMD, i.boreDiameter]),
    ).toEqual([
      [0, 600, 9],
      [600, 1000, 8],
    ]);
    close(result.holeVolumeToBitDepthBbl, 67800 / 1029.4);
    expect(
      calculateWellbore({ ...fixture, sections: sections.toReversed() }),
    ).toEqual(result);
  });
  test("liner changes the effective bore at its actual top", () => {
    const [casing, hole] = fixture.sections;
    const result = calculateWellbore({
      bitDepth: 10000,
      totalDepth: 10000,
      sections: [
        { ...casing, bottomMD: 5000, boreDiameter: 8.625 },
        { ...casing, topMD: 4500, bottomMD: 8000, boreDiameter: 6.276 },
        { ...hole, topMD: 8000, bottomMD: 10000, boreDiameter: 6.125 },
      ],
    });
    expect(
      result.intervals.map((i) => [i.topMD, i.bottomMD, i.boreDiameter]),
    ).toEqual([
      [0, 4500, 8.625],
      [4500, 8000, 6.276],
      [8000, 10000, 6.125],
    ]);
  });
  test("equal casing IDs without OD resolve to the shared diameter", () => {
    const [casing] = fixture.sections;
    expect(
      calculateWellbore({
        ...fixture,
        sections: [...fixture.sections, { ...casing, outerDiameter: null }],
      }),
    ).toEqual(calculateWellbore(fixture));
  });
  test("overlap cannot hide missing IDs, casing interference or conflicting open holes", () => {
    const [casing, hole] = fixture.sections;
    const add = (section: typeof casing) =>
      calculateWellbore({
        ...fixture,
        sections: [...fixture.sections, section],
      });
    expect(() => add({ ...casing, boreDiameter: null })).toThrow(
      CalculationError,
    );
    expect(() =>
      add({ ...casing, boreDiameter: 9, outerDiameter: 10.01 }),
    ).toThrow(/exceeds the enclosing ID/);
    expect(() => add({ ...hole, boreDiameter: 9 })).toThrow(
      /conflicting open-hole diameters/,
    );
  });
  test("detailed equivalent to simple with identical diameters", () => {
    const ds = calculateDrillString({
      ...fixture,
      bha: [
        {
          geometryMode: "detailed",
          sortNumber: 0,
          components: [
            { ...tool, length: 150, sortNumber: 1 },
            { ...tool, length: 250, sortNumber: 0 },
          ],
        },
      ],
    });
    expect(ds.intervals.map((i) => i.length)).toEqual([500, 250, 150]);
    expect(ds.totalBhaLengthFt).toBe(400);
    close(ds.totalInternalVolumeBbl, 11600 / 1029.4);
    close(ds.totalClosedDisplacementBbl, 26900 / 1029.4);
    close(ds.totalSteelDisplacementBbl, 15300 / 1029.4);
  });
  test("partial insertion clips only the submerged assembly", () => {
    const ds = calculateDrillString({ ...fixture, bitDepth: 200 });
    expect(ds.partiallyInserted).toBe(true);
    expect(ds.intervals.map((i) => i.length)).toEqual([200]);
    expect(ds.remainingDrillPipeLengthFt).toBe(0);
  });
  test("annular capacity, area and velocity", () => {
    const a = { boreDiameter: 10, outerDiameter: 5 };
    const v = calculateAnnularVolume({ ...a, length: 200 });
    close(v.annularAreaSquareInches, 58.90486225480862);
    close(v.annularCapacityBblPerFt, 75 / 1029.4);
    close(v.annularVolumeBbl, 15000 / 1029.4);
    close(
      calculateAnnularVelocity({ ...a, flowRate: 300 }).annularVelocityFtPerMin,
      98.04,
    );
    close(
      calculateAnnularVelocity({
        boreDiameter: 0.254,
        outerDiameter: 0.127,
        diameterUnit: "m",
        flowRate: 0.02,
        flowUnit: "m3/s",
      }).annularVelocityMPerSecond,
      0.02 / ((Math.PI / 4) * (0.254 ** 2 - 0.127 ** 2)),
    );
  });
  test("zero clearance cannot yield a valid velocity", () => {
    expect(() =>
      calculateAnnularVelocity({
        boreDiameter: 5,
        outerDiameter: 5,
        flowRate: 300,
      }),
    ).toThrow(CalculationError);
  });
});
describe("return path, tank and total time", () => {
  test("split at both 500 and 600, stop at bit, then calculate TCT", () => {
    const r = calculateCirculation(fixture);
    expect(r.annularIntervals.map((i) => [i.topMD, i.bottomMD])).toEqual([
      [0, 500],
      [500, 600],
      [600, 900],
    ]);
    // 500*(100-25) + 100*(100-36) + 300*(64-36)
    const ann = 52300 / 1029.4;
    close(r.totalAnnularVolumeBbl, ann);
    close(r.bottomsUp.minutes, (ann * 42) / 396.5750726349713);
    const t = circulation(
      180,
      r.totalAnnularVolumeBbl,
      r.drillString.totalInternalVolumeBbl,
      r.pumpSystem.totalFlowRateGpm,
    );
    close(t.volume, 180 + 63900 / 1029.4);
    close(t.minutes, ((180 + 63900 / 1029.4) * 42) / 396.5750726349713);
  });
  test("nonzero return reference", () => {
    const r = calculateCirculation({ ...fixture, surfaceReturnMD: 100 });
    close(r.totalAnnularVolumeBbl, 44800 / 1029.4);
    close(r.drillString.totalInternalVolumeBbl, 10000 / 1029.4);
  });
  test("missing ID blocks TCT but preserves bottoms up", () => {
    const r = calculateCirculation({
      ...fixture,
      drillPipe: { ...pipe, innerDiameter: null },
    });
    expect(r.bottomsUp.status).toBe("complete");
    expect(r.drillString.totalInternalVolumeBbl).toBeNull();
    expect(
      circulation(180, r.totalAnnularVolumeBbl, null, 300).minutes,
    ).toBeNull();
  });
  test("doubling SPM halves bottoms up", () => {
    const r = calculateCirculation({
      ...fixture,
      pumps: [{ ...pump, spm: 200 }],
    });
    close(r.bottomsUp.minutes, ((52300 / 1029.4) * 42) / 793.1501452699426);
  });
  test("fill and metric tonnes with density in lb/ft³", () => {
    const t = tank(100, 400, 72);
    close(t.fill, 25);
    close(t.tonnes, 40425 * 0.00045359237);
    expect(tank(100, 400, null).tonnes).toBeNull();
    expect(tank(0, 400, null).tonnes).toBe(0);
  });
  test("zero and unknown are distinct in total circulation", () => {
    expect(circulation(0, 100, 20, 420)).toEqual({ volume: 120, minutes: 12 });
    expect(circulation(null, 100, 20, 420)).toEqual({
      volume: null,
      minutes: null,
    });
    expect(circulation(100, 100, 20, 0)).toEqual({
      volume: 220,
      minutes: null,
    });
  });
});
