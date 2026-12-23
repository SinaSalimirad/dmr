import type { Day } from "@/hooks/use-hydraulics";

export type Report = NonNullable<Day["report"]>;
export type Snapshot = NonNullable<Day["snapshot"]>;
export type Results = { report: Report; snapshot: Snapshot };
export type Interval = ReturnType<typeof intervals>[number];
export type Value = number | undefined | null;
export function fmt(n: Value, digits = 2, min = digits) {
  return n == null || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString("en-US", {
        minimumFractionDigits: min,
        maximumFractionDigits: digits,
      });
}
export const md = (n: Value) => fmt(n, 2, 0);
export function intervals({ report, snapshot }: Results) {
  const tools = snapshot.bha.flatMap((tool) => {
    const name = ["mwd", "lwd"].includes(tool.tool_type)
      ? tool.tool_type.toUpperCase()
      : tool.tool_type[0].toUpperCase() +
        tool.tool_type.slice(1).replaceAll("_", " ");
    return tool.geometry_mode === "simple"
      ? [name]
      : tool.components.map((c) => `${name} · ${c.name}`);
  });
  // The engine builds from the bit upwards. Clipping at return MD removes
  // leading components only, even when the first visible one is partial.
  const string = report.drillString?.intervals ?? [];
  const offset = tools.length - string.length;
  return report.annularIntervals.map((row) => {
    const index = string.findIndex(
      (s) => s.topMD <= row.topMD && s.bottomMD >= row.bottomMD,
    );
    const element =
      index < 0
        ? "—"
        : string[index].kind === "drill_pipe"
          ? "Drill pipe"
          : (tools[offset + index] ?? "—");
    return {
      ...row,
      element,
      id: `${row.topMD}-${row.bottomMD}`,
      range: `${md(row.topMD)}–${md(row.bottomMD)}`,
    };
  });
}
export function routedPumps({ snapshot, report }: Results) {
  return snapshot.pumps
    .filter((p) => p.routed)
    .map((pump, i) => ({
      ...pump,
      output: report.pumpSystem?.pumps[i],
      strokes: report.bottomsUp?.pumpStrokes[i],
    }));
}
export function timeline(r: Report) {
  const stages = [
    {
      name: "Down string",
      minutes: r.down.minutes,
      volume: r.down.volume,
      color: "#2165da",
      description: "Fluid travels inside the string to the bit.",
    },
    {
      name: "Bottoms up",
      minutes: r.bottomsUp?.minutes,
      volume: r.totalAnnularVolumeBbl,
      color: "#079884",
      description: "Fluid returns through the annulus to the return reference.",
    },
    {
      name: "Active pits",
      minutes: r.turnover.minutes,
      volume: r.turnover.volume,
      color: "#8066cd",
      description: "Turnover includes only active pits connected to the loop.",
    },
  ];
  const total = r.tct.minutes;
  const complete =
    total !== null &&
    total > 0 &&
    stages.every((s) => Number.isFinite(s.minutes));
  return stages.map((s) => ({
    ...s,
    percent: complete && s.minutes != null ? (s.minutes / total) * 100 : null,
  }));
}
