import { ScanLine } from "lucide-react";
import Link from "next/link";
import { HydraulicSchematic } from "@/app/hydraulics/_components/schematic";
import { useIntervalSelection } from "@/app/hydraulics/_hooks/use-interval-selection";
import type { Results } from "@/app/hydraulics/_lib/model";
import { card, cardHeader, cardTitle } from "@/app/wellbore/_components/styles";
import type { Inputs, OverviewData } from "@/lib/report-readiness";

export function DashboardSchematic({
  data,
  inputs,
}: {
  data: OverviewData;
  inputs: Inputs;
}) {
  const { report, snapshot } = data;
  if (snapshot && report && report.annularIntervals.length)
    return <Drawing report={report} snapshot={snapshot} />;
  const target = snapshot
    ? (inputs.slice(0, 3).find((i) => i.reason) ?? inputs[2])
    : { href: "/hydraulics", name: "Hydraulics" };
  return (
    <article className={`${card} flex flex-col`}>
      <header className={cardHeader}>
        <h2 className={cardTitle}>Well schematic</h2>
      </header>
      <div className="flex min-h-48 flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-subtle">
        <ScanLine size={32} />
        <p>
          {snapshot
            ? "A resolved wellbore and string interval is required."
            : "No hydraulic geometry available for this date."}
        </p>
        <Link
          className="font-medium text-primary print:hidden"
          href={target.href}
        >
          Open {target.name} ↗
        </Link>
      </div>
    </article>
  );
}
function Drawing(data: Results) {
  const { rows, selected, select } = useIntervalSelection(data);
  return (
    <div className="overview-drawing relative min-w-0">
      <HydraulicSchematic
        rows={rows}
        selected={selected}
        select={select}
        snapshot={data.snapshot}
        flow={data.report.pumpSystem?.totalFlowRateGpm}
      />
      <Link
        className="mt-2 block text-center text-xs font-medium text-primary print:hidden"
        href="/hydraulics"
      >
        Open Hydraulics ↗
      </Link>
    </div>
  );
}
