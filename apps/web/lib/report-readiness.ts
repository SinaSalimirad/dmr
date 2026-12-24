import {
  CalculationError,
  calculateBha,
  type PitReading,
  pitTotals,
  validateBha,
  validateOperating,
  validatePump,
} from "@dmr/calculations";
import { toolName } from "@/app/bha/_lib/assembly";
import {
  fmt,
  md,
  type Report,
  type Snapshot,
} from "@/app/hydraulics/_lib/model";

type Status =
  | "Ready"
  | "Incomplete"
  | "Not configured"
  | "Needs attention"
  | "Not applicable";
type Reading = PitReading & { mud_system_id: string | null };
export type OverviewData = {
  snapshot: Snapshot | null;
  report: Report | null;
  rows: readonly Reading[];
};
type Check = { summary: string; status: Status; reason?: string };
function check(
  summary: string,
  status: Status = "Ready",
  reason?: string,
): Check {
  return { summary, status, reason };
}
function wellbore({ sections, operating }: Snapshot, report: Report) {
  const actual = sections.filter((s) =>
    [
      s.top_md,
      s.bottom_md,
      s.bore_diameter,
      s.outer_diameter,
      s.linear_weight,
      s.grade,
    ].some((v) => v != null),
  );
  if (!actual.length)
    return check(
      "No actual sections",
      "Not configured",
      "Enter actual sections and update the dated geometry in Hydraulics.",
    );
  const summary = `${actual.length} section${actual.length === 1 ? "" : "s"} · ${md(operating.total_depth)} ft TD`;
  if (
    actual.some(
      (s) => s.top_md == null || s.bottom_md == null || s.bore_diameter == null,
    )
  )
    return check(
      summary,
      "Incomplete",
      "Complete section depths and bore diameters.",
    );
  const issue = report.issues.find((i) => i.field.startsWith("sections"));
  if (issue) return check(summary, "Needs attention", issue.message);
  if (report.holeTD == null)
    return check(
      summary,
      "Incomplete",
      "Check depth references in Drill String to resolve coverage to TD.",
    );
  return check(summary);
}
function assembly({ bha }: Snapshot, report: Report) {
  if (!bha.length) return check("No fixed assembly", "Not applicable");
  if (bha.some((t) => !validateBha(t).value))
    return check(
      "Invalid tool geometry",
      "Needs attention",
      "Check tool lengths, geometry modes and component diameters.",
    );
  const result = calculateBha(bha);
  const summary = `${md(result.length)} ft · ${bha.length === 1 ? toolName(bha[0].tool_type) : `${bha.length} tools`}`;
  if (result.intervals.some((i) => i.innerDiameter === 0))
    return check(
      summary,
      "Needs attention",
      "Verify the zero ID and through-flow passage in the assembly.",
    );
  if (result.internalVolumeBbl == null)
    return check(
      summary,
      "Incomplete",
      "Enter missing tool IDs to calculate internal volume.",
    );
  const issue = report.issues.find((i) => i.field.startsWith("bha"));
  return issue
    ? check(summary, "Needs attention", issue.message)
    : check(summary);
}
function stringInput({ operating: o }: Snapshot, r: Report) {
  const summary = `${md(o.bit_depth)} ft to bit${o.drill_pipe_od != null ? ` · ${fmt(o.drill_pipe_od, 4, 0)} in pipe` : ""}`;
  if (!validateOperating(o).value)
    return check(
      summary,
      "Needs attention",
      "Check pipe dimensions, return reference and depth order.",
    );
  if (o.bit_depth == null || o.total_depth == null)
    return check(summary, "Incomplete", "Enter bit depth and total depth.");
  const issue = r.issues.find(
    (i) =>
      i.code === "insufficient_clearance" || i.field.startsWith("drillPipe"),
  );
  if (issue)
    return check(
      summary,
      issue.code === "missing_input" ? "Incomplete" : "Needs attention",
      issue.message,
    );
  if (!r.drillString)
    return check(
      summary,
      "Incomplete",
      "Check the assembly and pipe dimensions to resolve string intervals.",
    );
  const pipe = r.drillString.intervals.find((i) => i.kind === "drill_pipe");
  if (pipe?.innerDiameter === 0)
    return check(
      summary,
      "Needs attention",
      "Verify the drill pipe through-flow passage.",
    );
  if (pipe && pipe.innerDiameter == null)
    return check(
      summary,
      "Incomplete",
      "Enter drill pipe ID to calculate internal volume.",
    );
  return check(summary);
}
function pumps({ pumps }: Snapshot, r: Report) {
  if (!pumps.length)
    return check(
      "No pumps configured",
      "Not configured",
      "Configure a triplex pump.",
    );
  const routed = pumps.filter((p) => p.routed);
  const summary = `${routed.length} routed${routed.length ? ` · ${routed.map((p) => md(p.spm)).join(" / ")} spm` : ""}`;
  if (pumps.some((p) => !validatePump(p).value))
    return check(
      summary,
      "Needs attention",
      "Check pump dimensions, efficiency and speed.",
    );
  if (!routed.length)
    return check(
      summary,
      "Incomplete",
      "Route a pump to the circulation loop.",
    );
  if (routed.some((p) => p.spm == null))
    return check(summary, "Incomplete", "Enter SPM for all routed pumps.");
  const flow = r.pumpSystem?.totalFlowRateGpm;
  if (flow == null)
    return check(summary, "Needs attention", "Check the routed pump inputs.");
  return check(flow === 0 ? `${summary} · Stopped` : summary);
}
function pits({ rows, report }: OverviewData) {
  if (!rows.length)
    return check(
      "No daily readings",
      "Not configured",
      "Save pit readings for this date to calculate total circulation time.",
    );
  try {
    const totals = report?.pits ?? pitTotals(rows);
    const summary = `${md(totals.active)} bbl active · ${md(totals.reserve)} bbl reserve`;
    if (rows.some((row) => row.volume == null))
      return check(
        summary,
        "Incomplete",
        "Enter each pit volume, including zero for empty pits.",
      );
    if (
      rows.some(
        (row) => row.status !== "not_mud" && row.volume && !row.mud_system_id,
      )
    )
      return check(
        summary,
        "Incomplete",
        "Assign a mud system to each occupied mud pit.",
      );
    if (totals.loop == null)
      return check(
        summary,
        "Incomplete",
        "Confirm loop routing for every active pit.",
      );
    return check(summary);
  } catch (error) {
    if (!(error instanceof CalculationError)) throw error;
    return check(
      "Invalid readings",
      "Needs attention",
      "Check pit volumes, capacities and densities.",
    );
  }
}
export function reportReadiness(data: OverviewData) {
  const { snapshot, report } = data;
  const missing = check(
    "No hydraulic snapshot",
    "Not configured",
    "Initialize this date in Hydraulics.",
  );
  return [
    {
      name: "Wellbore",
      href: "/wellbore",
      ...(snapshot && report ? wellbore(snapshot, report) : missing),
    },
    {
      name: "Bottom hole assembly",
      href: "/bha",
      ...(snapshot && report ? assembly(snapshot, report) : missing),
    },
    {
      name: "Drill string",
      href: "/drill-string",
      ...(snapshot && report ? stringInput(snapshot, report) : missing),
    },
    {
      name: "Mud pumps",
      href: "/mud-pumps",
      ...(snapshot && report ? pumps(snapshot, report) : missing),
    },
    { name: "Mud pits & systems", href: "/mud-pits", ...pits(data) },
  ] as const;
}
export type Inputs = ReturnType<typeof reportReadiness>;
