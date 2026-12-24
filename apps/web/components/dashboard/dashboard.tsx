"use client";
import { ArrowUpRight, Printer } from "lucide-react";
import Link from "next/link";
import { ReportMetrics, Timeline } from "@/app/hydraulics/_components/results";
import { useMudPits } from "@/app/mud-pits/_hooks/use-mud-pits";
import { card } from "@/app/wellbore/_components/styles";
import { Button, buttonVariants } from "@/components/ui/button";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate } from "@/hooks/use-report-date";
import { reportDate } from "@/lib/report-date";
import { type OverviewData, reportReadiness } from "@/lib/report-readiness";
import { DashboardSchematic } from "./dashboard-schematic";
import { Diagnostics, ReportInputs } from "./report-inputs";

const layout = "grid gap-4 lg:grid-cols-[minmax(0,13fr)_minmax(340px,7fr)]";
export function Dashboard() {
  const [date] = useReportDate();
  const query = useEquipment(date);
  // Hydraulics includes the pit snapshots read in the same transaction.
  const failed = query.isError || query.isPaused;
  const noWell = query.error?.message === "Well not found.";
  const mud = useMudPits(failed && !noWell ? date : "");
  const day = !failed && query.data?.date === date ? query.data : null;
  const fallback =
    failed && !noWell && !mud.isError && mud.data?.date === date
      ? mud.data
      : null;
  const source = day ?? fallback;
  return (
    <div className="daily-overview min-h-screen bg-workspace text-[13px] text-foreground tabular-nums">
      <div className="mx-auto max-w-[1740px] space-y-4 p-4 lg:px-8 lg:py-5">
        {failed && (
          <div
            role="alert"
            className={`${card} flex flex-wrap items-center justify-between gap-2 p-4`}
          >
            {noWell
              ? "No well available."
              : "Hydraulics unavailable. Check your connection and retry."}
            <Button
              variant="outline"
              disabled={query.isFetching}
              onClick={() => query.refetch()}
            >
              Retry
            </Button>
          </div>
        )}
        {source ? (
          <Overview
            key={date}
            date={date}
            well={source.well}
            unavailable={failed}
            data={{
              snapshot: day?.snapshot ?? null,
              report: day?.report ?? null,
              rows: source.rows,
            }}
          />
        ) : (
          (!failed || mud.isLoading) && (
            <output
              aria-label="Loading daily overview"
              className="block animate-pulse space-y-4"
            >
              <div className="h-14 w-60 rounded-xl bg-muted" />
              <div className={`${card} h-24`} />
              <div className={layout}>
                <div className="space-y-4">
                  <div className={`${card} h-80`} />
                  <div className={`${card} h-40`} />
                </div>
                <div className={`${card} h-[32rem]`} />
              </div>
            </output>
          )
        )}
      </div>
    </div>
  );
}
export function Overview({
  date,
  well,
  data,
  unavailable = false,
}: {
  date: string;
  well: string;
  data: OverviewData;
  unavailable?: boolean;
}) {
  const { snapshot, report } = data;
  const inputs = reportReadiness(data);
  const incomplete = unavailable || inputs.some((i) => i.reason);
  const dependency =
    report &&
    report.tct.minutes == null &&
    report.pumpSystem?.totalFlowRateGpm !== 0
      ? inputs.find((i) => i.reason)?.reason
      : undefined;
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">
            <span className="print:hidden">Daily overview</span>
            <span className="hidden print:inline">
              Daily Mud Report · Summary
            </span>
          </h1>
          <p className="text-subtle">
            <span className="font-medium text-foreground">{well}</span>{" "}
            <span className="print:hidden"> / Daily mud report</span>
            <span className="hidden print:inline">
              {" "}
              · {reportDate(date)}
              {incomplete && " · Incomplete inputs"}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            Print summary
          </Button>
          <Link className={buttonVariants()} href="/hydraulics">
            Open hydraulics
            <ArrowUpRight />
          </Link>
        </div>
      </header>
      {!snapshot && !unavailable && (
        <p className={`${card} px-4 py-3`}>
          No hydraulic inputs for this date.{" "}
          <Link
            className="font-medium text-primary print:hidden"
            href="/hydraulics"
          >
            Open Hydraulics ↗
          </Link>
        </p>
      )}
      <ReportMetrics report={report} />
      <div className={`${layout} overview-grid`}>
        <div className="min-w-0 space-y-4">
          <ReportInputs inputs={inputs} unavailable={unavailable} />
          <Timeline
            compact
            dependency={dependency}
            snapshot={snapshot}
            report={report}
          />
        </div>
        <DashboardSchematic data={data} inputs={inputs} />
      </div>
      <Diagnostics inputs={inputs} initialized={!!snapshot} />
    </>
  );
}
