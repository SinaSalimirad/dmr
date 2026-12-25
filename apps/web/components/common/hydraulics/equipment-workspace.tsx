"use client";
import type { ComponentType } from "react";
import { Button } from "@/components/ui/button";
import type { Day } from "@/hooks/use-hydraulics";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate } from "@/hooks/use-report-date";
import { LoadingWorkspace } from "../engineering";
import { workspace } from "../engineering-styles";

type EditorProps = {
  latest: Day;
  reload: () => Promise<{ data?: Day; isSuccess: boolean }>;
};
export function EquipmentWorkspace({
  title,
  Editor,
}: {
  title: string;
  Editor: ComponentType<EditorProps>;
}) {
  const [date] = useReportDate();
  const query = useEquipment(date);
  const day = query.data?.date === date ? query.data : undefined;
  return (
    <div className={workspace}>
      {(query.error || query.isPaused) && (
        <p role="alert">
          {query.error?.message ?? "Offline. Reconnect and retry."}{" "}
          <Button variant="outline" onClick={() => query.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {day ? (
        <Editor
          key={JSON.stringify([day.wellId, date])}
          latest={day}
          reload={() => query.refetch()}
        />
      ) : (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[28px] font-semibold tracking-tight">
              {title}
            </h1>
          </header>
          {!query.error && !query.isPaused && <LoadingWorkspace />}
        </>
      )}
    </div>
  );
}
