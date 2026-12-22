"use client";
import { Button } from "@/components/ui/button";
import { useReportDate } from "@/hooks/use-report-date";
import { MudPitsEditor } from "./_components/editor";
import { useMudPits } from "./_hooks/use-mud-pits";

export default function Page() {
  const [date, setDate] = useReportDate();
  const query = useMudPits(date);
  if (query.error)
    return (
      <div className="p-6">
        {query.error.message}{" "}
        <Button onClick={() => query.refetch()}>Retry</Button>
      </div>
    );
  if (!query.data) return <p className="p-6">Loading mud pits…</p>;
  return (
    <MudPitsEditor
      key={date + query.data.revision}
      data={query.data}
      select={setDate}
    />
  );
}
