import { useState } from "react";
import { Button } from "@/components/ui/button";
import { type Day, useSaveHydraulics } from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import { reportDate } from "@/lib/report-date";
import { card, cardTitle } from "../../wellbore/_components/styles";

export function Initialize({ day }: { day: Day }) {
  const [source, setSource] = useState("");
  const save = useSaveHydraulics(day);
  useReportDateGuard({ busy: save.isPending });
  return (
    <fieldset
      disabled={save.isPending}
      className={`${card} min-w-0 space-y-4 p-6`}
    >
      <h2 className={cardTitle}>No hydraulic inputs for this date.</h2>
      <p>
        Initialize {reportDate(day.date)} with current geometry or copy
        equipment and geometry from a saved report. Pit readings always come
        from the selected date.
      </p>
      <Button
        onClick={() => {
          if (
            confirm(
              "Confirm current Wellbore MD in feet and bore diameter in inches.",
            )
          )
            save.mutate({ area: "initialize", source: null });
        }}
      >
        Initialize from current Wellbore
      </Button>
      <div className="flex flex-wrap items-center gap-3">
        <label>
          Source report{" "}
          <input
            type="date"
            className="h-9 rounded-md border border-border bg-background px-3 outline-primary"
            value={source}
            onChange={(e) => setSource(e.target.value)}
          />
        </label>
        <Button
          variant="outline"
          disabled={!source || source === day.date}
          onClick={() => save.mutate({ area: "initialize", source })}
        >
          Copy from another report date
        </Button>
      </div>
      {save.error && (
        <p role="alert">
          {save.error.message} Refresh to load the latest revision.
        </p>
      )}
    </fieldset>
  );
}
