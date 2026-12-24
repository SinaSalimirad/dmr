import { md } from "@/lib/engineering-format";
import { identify } from "@/lib/string-intervals";

export { fmt, md, type Value } from "@/lib/engineering-format";

import type { Day } from "@/hooks/use-hydraulics";

export type Report = NonNullable<Day["report"]>;
export type Snapshot = NonNullable<Day["snapshot"]>;
export type Results = { report: Report; snapshot: Snapshot };
export type Interval = ReturnType<typeof intervals>[number];
export function intervals({ report, snapshot }: Results) {
  const string = identify(report.drillString?.intervals ?? [], snapshot.bha);
  // Both engine outputs are ordered by MD. A tool can span several bore sections.
  let index = 0;
  return report.annularIntervals.map((row) => {
    while (index < string.length && string[index].bottomMD <= row.topMD)
      index++;
    const part = string[index];
    const element =
      part && part.topMD <= row.topMD && part.bottomMD >= row.bottomMD
        ? part.name
        : "—";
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
export function timeline(r: Report | null) {
  const stages = [
    {
      name: "Down string",
      minutes: r?.down.minutes,
      volume: r?.down.volume,
      color: "#2165da",
      description: "Fluid travels inside the string to the bit.",
    },
    {
      name: "Bottoms up",
      minutes: r?.bottomsUp?.minutes,
      volume: r?.totalAnnularVolumeBbl,
      color: "#079884",
      description: "Fluid returns through the annulus to the return reference.",
    },
    {
      name: "Active pits",
      minutes: r?.turnover.minutes,
      volume: r?.turnover.volume,
      color: "#8066cd",
      description: "Turnover includes only active pits connected to the loop.",
    },
  ];
  const total = r?.tct.minutes;
  const complete =
    total != null &&
    total > 0 &&
    stages.every((s) => Number.isFinite(s.minutes));
  return stages.map((s) => ({
    ...s,
    percent: complete && s.minutes != null ? (s.minutes / total) * 100 : null,
  }));
}
