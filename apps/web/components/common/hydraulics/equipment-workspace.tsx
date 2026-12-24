"use client";
import type { ComponentType } from "react";
import { Initialize } from "@/app/hydraulics/_components/initialize";
import { Button } from "@/components/ui/button";
import type { Day } from "@/hooks/use-hydraulics";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate } from "@/hooks/use-report-date";
import { LoadingWorkspace } from "../engineering";
import { workspace } from "../engineering-styles";

type EditorProps = {
  latest: Day & { snapshot: NonNullable<Day["snapshot"]> };
  reload: () => Promise<{ data?: Day; isSuccess: boolean }>;
};
export function EquipmentWorkspace({
  title,
  Editor,
  allowDraft = false,
}: {
  title: string;
  allowDraft?: boolean;
  Editor: ComponentType<EditorProps>;
}) {
  const [date] = useReportDate();
  const query = useEquipment(date);
  const day = query.data?.date === date ? query.data : undefined;
  const snapshot = day?.snapshot ?? (allowDraft ? day?.initialSnapshot : null);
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
      {day && snapshot ? (
        <Editor
          key={JSON.stringify([day.wellId, date])}
          latest={{ ...day, snapshot }}
          reload={() => query.refetch()}
        />
      ) : (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[28px] font-semibold tracking-tight">
              {title}
            </h1>
            <span>{day?.well}</span>
          </header>
          {day ? (
            <Initialize key={date} day={day} />
          ) : (
            !query.error && !query.isPaused && <LoadingWorkspace />
          )}
        </>
      )}
    </div>
  );
}
