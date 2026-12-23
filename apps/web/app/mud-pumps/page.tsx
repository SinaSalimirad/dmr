"use client";
import { Button } from "@/components/ui/button";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate } from "@/hooks/use-report-date";
import { Initialize } from "../hydraulics/_components/initialize";
import { Editor } from "./_components/editor";

export default function Page() {
  const [date] = useReportDate();
  const query = useEquipment(date);
  const day = query.data?.date === date ? query.data : undefined;
  return (
    <div className="mx-auto grid min-h-[80vh] grid-cols-1 content-start gap-5 bg-workspace p-4 text-[13px] text-foreground tabular-nums lg:p-8 [&_button:enabled]:cursor-pointer">
      {(query.error || query.isPaused) && (
        <p role="alert">
          {query.error?.message ?? "Offline. Reconnect and retry."}{" "}
          <Button variant="outline" onClick={() => query.refetch()}>
            Retry
          </Button>
        </p>
      )}
      {day?.snapshot ? (
        <Editor
          key={JSON.stringify([day.well, date])}
          latest={{ ...day, snapshot: day.snapshot }}
          reload={() => query.refetch()}
        />
      ) : (
        <>
          <header className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-[28px] font-semibold tracking-tight">
              Mud pumps
            </h1>
            <span>{day?.well}</span>
          </header>
          {day ? (
            <Initialize key={date} day={day} />
          ) : (
            !query.error && <p>Loading pumps…</p>
          )}
        </>
      )}
    </div>
  );
}
