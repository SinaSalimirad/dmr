"use client";
import { Button } from "@/components/ui/button";
import { useReportDate } from "@/hooks/use-report-date";
import { MudPitsEditor } from "./_components/editor";
import { useMudPits } from "./_hooks/use-mud-pits";

export default function Page() {
  const [date] = useReportDate();
  const query = useMudPits(date);
  if (query.error && !query.data)
    return (
      <div className="p-6">
        {query.error.message}{" "}
        <Button onClick={() => query.refetch()}>Retry</Button>
      </div>
    );
  if (!query.data || query.data.date !== date)
    return <p className="p-6">Loading mud pits…</p>;
  return <MudPitsEditor key={date} data={query.data} />;
}
