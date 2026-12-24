import { Copy } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { loadEquipment } from "@/hooks/use-hydraulics";
import { adjacentDate, reportDate } from "@/lib/report-date";
import type { Editor } from "../_hooks/use-bha-editor";

export function CopyAssembly({ editor: e }: { editor: Editor }) {
  const [source, setSource] = useState("");
  const { date, wellId } = e.day;
  const disabled = e.busy || e.conflict;

  async function copy() {
    if (disabled || !source || source >= date) return;
    e.setReloading(true);
    try {
      const day = await loadEquipment(wellId, source);
      const tools = day.snapshot?.bha;
      if (!tools?.length) {
        e.message("No saved BHA for this date.");
        return;
      }
      if (
        (e.dirty || e.rows.length) &&
        !confirm(
          `Replace the current BHA with tools from ${reportDate(source)}? You can undo this before saving.`,
        )
      )
        return;
      e.commit(tools);
      e.activate(tools[0].id);
    } catch (error) {
      e.message(error instanceof Error ? error.message : "Cannot load BHA.");
    } finally {
      e.setReloading(false);
    }
  }

  return (
    <fieldset disabled={disabled} className="flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-2">
        Previous report
        <input
          type="date"
          className="h-9 rounded-md border border-border bg-background px-3 outline-primary"
          max={adjacentDate(date, -1)}
          value={source}
          onChange={(event) => {
            setSource(event.target.value);
            e.message("");
          }}
        />
      </label>
      <Button
        variant="outline"
        disabled={!source || source >= date}
        onClick={copy}
      >
        <Copy /> Copy BHA
      </Button>
    </fieldset>
  );
}
