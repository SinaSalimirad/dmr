import { LoaderCircle, Plus, Save, Undo2 } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { Day } from "@/hooks/use-hydraulics";

import { type PumpDay, usePumpEditor } from "../_hooks/use-pump-editor";
import { Calculation, Diagnostics, Performance, Summary } from "./outputs";
import { PumpTable } from "./pump-table";
import { Schematic } from "./schematic";

export function Editor({
  latest,
  reload,
}: {
  latest: PumpDay;
  reload: () => Promise<{ data?: Day; isSuccess: boolean }>;
}) {
  const e = usePumpEditor(latest);
  async function refresh() {
    if (e.dirty && !confirm("Discard local pump edits and reload this date?"))
      return;
    e.setReloading(true);
    try {
      const response = await reload();
      if (response.isSuccess && response.data?.snapshot)
        e.reset({ ...response.data, snapshot: response.data.snapshot });
    } finally {
      e.setReloading(false);
    }
  }
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">
            Mud pumps
          </h1>
          <p className="text-subtle">
            Single-acting triplex pumps · Only routed pumps contribute to flow.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="self-center text-subtle">{latest.well}</span>{" "}
          <Button variant="outline" disabled={e.busy} onClick={() => e.add()}>
            <Plus />
            Add pump
          </Button>
          <Button
            variant="outline"
            disabled={e.busy || !e.canUndo}
            onClick={() => e.undo()}
          >
            <Undo2 />
            Undo
          </Button>
          <Button
            variant="outline"
            disabled={e.busy || !e.dirty}
            onClick={e.conflict ? refresh : () => e.reset(latest)}
          >
            Discard
          </Button>
          <Button disabled={!e.canSave} onClick={e.save}>
            {e.busy ? <LoaderCircle className="animate-spin" /> : <Save />}Save
            changes
          </Button>
        </div>
      </header>
      <Summary data={e.result} />
      <div className="min-w-0" inert={e.busy}>
        <PumpTable editor={e} />
      </div>
      <div
        className="flex flex-wrap items-center gap-3 text-xs text-subtle empty:hidden"
        aria-live="polite"
      >
        {e.notice && <span>{e.notice}</span>}
        {e.conflict ? (
          <>
            <span className="text-destructive">
              Pump data changed elsewhere. Reload the latest version before
              saving.
            </span>
            <Button variant="outline" disabled={e.busy} onClick={refresh}>
              Reload latest
            </Button>
          </>
        ) : e.error ? (
          <>
            <span className="text-destructive">{e.error.message}</span>
            <Button variant="outline" onClick={e.save}>
              Retry
            </Button>
          </>
        ) : null}
        <Diagnostics data={e.result} />
      </div>
      {e.selected && (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
          <Schematic key={e.selected.row.id} pump={e.selected} />
          <Calculation pump={e.selected} />
        </div>
      )}
      <Performance data={e.result} />
      <Link
        className="justify-self-end font-medium text-primary"
        href="/hydraulics"
      >
        View Hydraulics ↗
      </Link>
    </>
  );
}
