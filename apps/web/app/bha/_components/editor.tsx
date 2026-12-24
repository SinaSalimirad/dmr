import { Plus } from "lucide-react";
import Link from "next/link";
import { EditorActions } from "@/components/common/hydraulics/editor-actions";
import { Button } from "@/components/ui/button";
import type { Day } from "@/hooks/use-hydraulics";

import { type BhaDay, useBhaEditor } from "../_hooks/use-bha-editor";
import { Conversion } from "./conversion";
import { Details, Summary } from "./outputs";
import { AssemblySchematic } from "./schematic";
import { Tables } from "./tables";
export function Editor({
  latest,
  reload,
}: {
  latest: BhaDay;
  reload: () => Promise<{ data?: Day; isSuccess: boolean }>;
}) {
  const e = useBhaEditor(latest);
  async function refresh() {
    if (e.dirty && !confirm("Discard local bha edits and reload this date?"))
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
            Bottom hole assembly
          </h1>
          <p className="text-subtle">
            Tools ordered from surface to bit · Expand a tool to edit its
            components.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="self-center text-subtle">{latest.well}</span>{" "}
          <Button variant="outline" disabled={e.busy} onClick={() => e.add()}>
            <Plus />
            Add tool
          </Button>
          <EditorActions
            editor={e}
            discard={e.conflict ? refresh : () => e.reset(latest)}
          />
        </div>
      </header>
      <Summary data={e.result} />
      <div
        className="flex flex-wrap items-center gap-3 text-xs text-subtle empty:hidden"
        aria-live="polite"
      >
        {e.notice && <span>{e.notice}</span>}
        {e.conflict ? (
          <>
            <span className="text-destructive">
              Equipment data changed elsewhere. Reload the latest version before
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
      </div>
      <div
        inert={e.busy}
        className="grid min-w-0 grid-cols-1 items-start gap-5 min-[1151px]:grid-cols-[minmax(0,7fr)_minmax(344px,3fr)]"
      >
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Tables e={e} />
          <Details e={e} />
        </div>
        <AssemblySchematic e={e} />
      </div>
      {e.conversion && (
        <Conversion
          row={e.conversion}
          close={() => e.setConversion(undefined)}
          apply={(row) => e.commit(e.replace(row))}
        />
      )}
      <Link
        className="justify-self-end font-medium text-primary"
        href="/hydraulics"
      >
        View Hydraulics ↗
      </Link>
    </>
  );
}
