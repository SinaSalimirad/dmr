"use client";

import { RefreshCw } from "lucide-react";
import { LoadingWorkspace } from "@/components/common/engineering";
import { Button } from "@/components/ui/button";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate } from "@/hooks/use-report-date";
import { reportDate } from "@/lib/report-date";
import { Initialize } from "./_components/initialize";
import { ResultsView } from "./_components/results";

export default function Page() {
  const [date] = useReportDate();
  const query = useEquipment(date);
  const day = query.data?.date === date ? query.data : null;
  return (
    <div className="hydraulic-report min-h-screen bg-workspace text-foreground text-[13px] tabular-nums">
      <div className="mx-auto max-w-[1800px] space-y-5 p-4 lg:p-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-semibold tracking-tight">
              Hydraulics
            </h1>
            <p className="text-subtle">
              Steady flow estimate · Calculated from saved inputs for this date
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{day?.well}</span>
            {date && (
              <span className="hidden print:inline">{reportDate(date)}</span>
            )}
            <Button
              variant="outline"
              className="print:hidden"
              disabled={!date || query.isFetching}
              onClick={() => query.refetch()}
            >
              <RefreshCw className={query.isFetching ? "animate-spin" : ""} />
              Refresh
            </Button>
          </div>
        </header>
        {query.error || query.isPaused ? (
          <p role="alert">
            {query.error?.message ?? "Offline. Reconnect and refresh."}
          </p>
        ) : !day ? (
          <LoadingWorkspace />
        ) : day.report && day.snapshot ? (
          <ResultsView
            key={day.date + day.wellId}
            report={day.report}
            snapshot={day.snapshot}
          />
        ) : (
          <Initialize key={day.date} day={day} />
        )}
      </div>
    </div>
  );
}
