import { expect, test } from "bun:test";
import { createRequire } from "node:module";
import { ResultsView } from "../apps/web/app/hydraulics/_components/results";
import type { Snapshot as HydraulicsSnapshot } from "../apps/web/app/hydraulics/_lib/model";
import {
  fmt,
  intervals,
  routedPumps,
  timeline,
} from "../apps/web/app/hydraulics/_lib/model";
import { depthY } from "../apps/web/app/wellbore/_lib/model";
import { reportDate } from "../apps/web/lib/report-date";
import { calculateReport, type PitReading } from "../packages/calculations/src";

const section = { outer_diameter: null, linear_weight: null, grade: null };
const pump = {
  model: "Triplex",
  stroke_length: 12,
  liner_diameter: 6,
  efficiency_percent: 90,
  spm: 100,
  routed: true,
  id: "main",
};
const pit: PitReading = {
  status: "active",
  in_loop: true,
  volume: 180,
  pit_capacity: 400,
  mud_weight: null,
};
const snapshot: HydraulicsSnapshot = {
  revision: "test",
  sections: [
    {
      ...section,
      id: "c",
      section_type: "surface_casing",
      top_md: 0,
      bottom_md: 600,
      bore_diameter: 10,
    },
    {
      ...section,
      id: "o",
      section_type: "open_hole",
      top_md: 600,
      bottom_md: 1000,
      bore_diameter: 8,
    },
  ],
  operating: {
    total_depth: 1000,
    bit_depth: 900,
    surface_return_md: 0,
    drill_pipe_od: 5,
    drill_pipe_id: 4,
    spp: null,
  },
  bha: [
    {
      tool_type: "drill_collar",
      id: "collar",
      geometry_mode: "simple",
      components: [],
      length: 400,
      outer_diameter: 6,
      inner_diameter: 3,
    },
  ],
  pumps: [{ ...pump, id: "spare", routed: false, spm: 50 }, pump],
};
const report = calculateReport(snapshot, [pit]);
test("dated units, interval identities and schematic coordinates", () => {
  expect(reportDate("2026-07-28")).toBe("28 Jul 2026");
  expect([0, null, undefined, NaN, Infinity].map((v) => fmt(v))).toEqual([
    "0.00",
    "—",
    "—",
    "—",
    "—",
  ]);
  const rows = intervals({ snapshot, report });
  expect(rows.map((r) => [r.id, r.element])).toEqual([
    ["0-500", "Drill pipe"],
    ["500-600", "Drill collar"],
    ["600-900", "Drill collar"],
  ]);
  expect(depthY(rows[2].topMD, 1000, 476)).toBe(276);
  expect(depthY(0, 0, 476)).toBe(36);
});
test("routed pumps retain model and strokes, timing uses unrounded minutes", () => {
  const [main] = routedPumps({ snapshot, report });
  expect(main.id).toBe("main");
  expect(main.strokes).toBeCloseTo(538.07, 2);
  expect(main.output?.flowRateGpm).toBeCloseTo(396.575073, 5);
  expect(report.tct.minutes).toBeCloseTo(25.63739, 5);
  expect(report.totalAnnularVolumeBbl).toBeCloseTo(50.806295, 5);
  expect(report.belowBit).toBeCloseTo(6.217214, 5);
  expect(
    timeline(report).reduce((a, s) => a + (s.percent ?? 0), 0),
  ).toBeCloseTo(100, 10);
  const fast = calculateReport(
    { ...snapshot, pumps: [{ ...pump, spm: 200 }] },
    [pit],
  );
  expect(fast.tct.minutes).toBeCloseTo(12.818695, 5);
  expect(fast.pumpSystem?.totalFlowRateGpm).toBeCloseTo(793.150146, 5);
});
test("partial calculations survive unknown or zero flow and missing pit or ID", () => {
  for (const spm of [null, 0]) {
    const r = calculateReport({ ...snapshot, pumps: [{ ...pump, spm }] }, [
      pit,
    ]);
    expect(r.pumpSystem?.totalFlowRateGpm).toBe(spm);
    expect(r.totalAnnularVolumeBbl).toBe(report.totalAnnularVolumeBbl);
    expect(timeline(r).every((s) => s.percent === null)).toBeTrue();
  }
  for (const r of [
    calculateReport(snapshot, []),
    calculateReport(snapshot, [{ ...pit, in_loop: null }]),
    calculateReport(
      {
        ...snapshot,
        operating: { ...snapshot.operating, drill_pipe_id: null },
      },
      [pit],
    ),
  ]) {
    expect(r.bottomsUp?.minutes).toBe(report.bottomsUp?.minutes);
    expect(r.tct.minutes).toBeNull();
    expect(timeline(r)[1].percent).toBeNull();
    expect(r.issues.length).toBeGreaterThan(0);
  }
});
test("only on-loop volume changes TCT and invalid geometry has diagnostics", () => {
  expect(
    calculateReport(snapshot, [pit, { ...pit, status: "reserve" }]).tct,
  ).toEqual(report.tct);
  const changed = calculateReport(snapshot, [{ ...pit, volume: 230 }]);
  expect(changed.tct.minutes).not.toBe(report.tct.minutes);
  expect(changed.bottomsUp).toEqual(report.bottomsUp);
  expect(
    calculateReport({ ...snapshot, sections: [] }, [pit]).issues.length,
  ).toBeGreaterThan(0);
});

// React and its SSR renderer are workspace dependencies of the web app.
const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
const { createElement } = web("react");
const { renderToStaticMarkup } = web("react-dom/server");
function render(data: HydraulicsSnapshot, rows: PitReading[]) {
  return renderToStaticMarkup(
    createElement(ResultsView, {
      snapshot: data,
      report: calculateReport(data, rows),
    }),
  );
}
test("summary, depth controls and detail headings render with saved inputs", () => {
  const html = render(snapshot, [pit]);
  for (const text of [
    "396.58",
    "25.64",
    "interval-500-600",
    "Drill collar 500–600 ft",
    "Pump performance",
    "Volume breakdown",
    "Circulation details",
  ])
    expect(html).toContain(text);
});
test("partial reports render independent results and navigation", () => {
  const html = render(snapshot, []);
  expect(html).toContain("5.38");
  expect(html).toContain("/mud-pits");
  expect(html).not.toContain("25.64");
  expect(
    render({ ...snapshot, pumps: [{ ...pump, spm: 0 }] }, [pit]),
  ).toContain("No flow");
  expect(
    render({ ...snapshot, pumps: [{ ...pump, spm: null }] }, [pit]),
  ).toContain("Flow unknown");
});
test("clipped assemblies keep the bit-side component and the original date stays independent", () => {
  const next: HydraulicsSnapshot = {
    ...snapshot,
    operating: { ...snapshot.operating, surface_return_md: 750 },
    bha: [
      {
        ...snapshot.bha[0],
        geometry_mode: "detailed",
        length: null,
        outer_diameter: null,
        components: ["Upper", "Lower"].map((name) => ({
          name,
          id: name,
          length: 200,
          outer_diameter: 6,
          inner_diameter: 3,
        })),
      },
    ],
  };
  const [clipped] = intervals({
    snapshot: next,
    report: calculateReport(next, [pit]),
  });
  expect(clipped.element).toBe("Drill collar · Lower");
  expect(clipped.id).toBe("750-900");
  expect(intervals({ snapshot, report })[0].id).toBe("0-500");
});
