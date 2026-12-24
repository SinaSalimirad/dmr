import { expect, test } from "bun:test";
import { createRequire } from "node:module";
import type { Snapshot as HydraulicsSnapshot } from "../apps/web/app/hydraulics/_lib/model";
import { Overview } from "../apps/web/components/dashboard/dashboard";
import { reportReadiness } from "../apps/web/lib/report-readiness";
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
const pit: PitReading & { mud_system_id: string } = {
  mud_system_id: "system",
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
function data(s: HydraulicsSnapshot = snapshot, rows = [pit]) {
  return { snapshot: s, report: calculateReport(s, rows), rows };
}
const web = createRequire(new URL("../apps/web/package.json", import.meta.url));
const { createElement } = web("react");
const { renderToStaticMarkup } = web("react-dom/server");
function render(
  day: Parameters<typeof reportReadiness>[0],
  date = "2026-07-28",
) {
  return renderToStaticMarkup(
    createElement(Overview, { data: day, date, well: "Test well" }),
  );
}
test("overview uses saved results, navigation and printable dated summary", () => {
  const html = render(data());
  for (const text of [
    "5 of 5 ready",
    "Daily Mud Report · Summary",
    "28 Jul 2026",
    "Test well",
    "396.58",
    "50.81",
    "25.64",
    "1.19",
    "5.38",
    "19.06",
    "Measured depth schematic",
  ])
    expect(html).toContain(text);
  for (const path of [
    "wellbore",
    "bha",
    "drill-string",
    "mud-pumps",
    "mud-pits",
    "hydraulics",
  ])
    expect(html).toContain(`href="/${path}"`);
  expect(html).not.toContain("Needs attention");
});
test("empty date keeps independent pit readings without carrying a hydraulic snapshot", () => {
  const empty = { report: null, snapshot: null, rows: [pit] };
  const html = render(empty, "2026-07-29");
  expect(html).toContain("29 Jul 2026");
  expect(html).toContain("No hydraulic inputs for this date.");
  expect(html).toContain("180 bbl active");
  expect(html).not.toContain("396.58");
  expect(render(data())).toContain("25.64");
});
test("missing and unknown readings preserve independent stages", () => {
  for (const rows of [[], [{ ...pit, in_loop: null }]]) {
    const day = data(snapshot, rows);
    expect(reportReadiness(day)[4].reason).toBeTruthy();
    const html = render(day);
    expect(html).toContain("5.38");
    expect(html).not.toContain("25.64");
    expect(html).not.toContain("% of circulation");
  }
  expect(
    reportReadiness(data(snapshot, [{ ...pit, mud_system_id: "" }]))[4].status,
  ).toBe("Incomplete");
  expect(
    reportReadiness(data(snapshot, [{ ...pit, volume: 401 }]))[4].status,
  ).toBe("Needs attention");
});
test("readiness separates pump configuration, routing, speed and stopped flow", () => {
  const check = (pumps: HydraulicsSnapshot["pumps"]) =>
    reportReadiness(data({ ...snapshot, pumps }))[3];
  expect(check([]).status).toBe("Not configured");
  expect(check([{ ...pump, routed: false }]).reason).toContain("Route");
  expect(check([{ ...pump, spm: null }]).status).toBe("Incomplete");
  const stopped = data({ ...snapshot, pumps: [{ ...pump, spm: 0 }] });
  expect(reportReadiness(stopped)[3].status).toBe("Ready");
  expect(render(stopped)).toContain("No flow");
  expect(render(stopped)).toContain("0.00");
});
test("geometry coverage, assembly and pipe completeness are evaluated independently", () => {
  const [c, o] = snapshot.sections;
  const inner = { ...c, id: "inner", bore_diameter: 9 };
  expect(
    reportReadiness(data({ ...snapshot, sections: [c, inner, o] }))[0].status,
  ).toBe("Ready");
  for (const sections of [
    [c],
    [c, { ...inner, outer_diameter: 10.5 }, o],
    [c, { ...o, bore_diameter: null }],
  ]) {
    expect(reportReadiness(data({ ...snapshot, sections }))[0].status).not.toBe(
      "Ready",
    );
  }
  expect(reportReadiness(data({ ...snapshot, bha: [] }))[1].status).toBe(
    "Not applicable",
  );
  expect(
    reportReadiness(
      data({
        ...snapshot,
        bha: [{ ...snapshot.bha[0], inner_diameter: null }],
      }),
    )[1].status,
  ).toBe("Incomplete");
  expect(
    reportReadiness(
      data({
        ...snapshot,
        operating: { ...snapshot.operating, drill_pipe_id: null },
      }),
    )[2].status,
  ).toBe("Incomplete");
});
