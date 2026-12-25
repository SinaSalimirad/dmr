"use client";
import { LoadingWorkspace } from "@/components/common/engineering";
import { workspace } from "@/components/common/engineering-styles";
import { Button } from "@/components/ui/button";
import { useReportDate } from "@/hooks/use-report-date";
import { useMudPits } from "../_hooks/use-mud-pits";
import { MudPitsEditor } from "./editor";

export function MudPitsWorkspace() {
  const [date] = useReportDate();
  const query = useMudPits(date);
  if ((query.isPaused || query.error) && !query.data)
    return (
      <div role="alert" className="p-6">
        {query.error?.message ?? "Offline. Reconnect and retry."}{" "}
        <Button onClick={() => query.refetch()}>Retry</Button>
      </div>
    );
  if (!query.data || query.data.date !== date)
    return (
      <div className={workspace}>
        <LoadingWorkspace />
      </div>
    );
  return (
    <>
      {(query.isPaused || query.error) && (
        <p role="alert" className="p-4">
          Refresh failed. Showing previously loaded readings.{" "}
          <Button variant="outline" onClick={() => query.refetch()}>
            Retry
          </Button>
        </p>
      )}
      <MudPitsEditor
        key={JSON.stringify([query.data.wellId, date])}
        data={query.data}
      />
    </>
  );
}
