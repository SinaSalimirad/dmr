"use client";
import { FlaskConical, LoaderCircle, Plus, Save, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MudData } from "../_hooks/use-mud-pits";
import { useMudReadings } from "../_hooks/use-mud-readings";
import { Management } from "./management";
import { Inventory, Loop, Summary } from "./overview";
import { ReadingsTable } from "./readings-table";
export function MudPitsEditor({
  data: latest,
  select,
}: {
  data: MudData;
  select: (date: string) => void;
}) {
  const {
    data,
    rows,
    result,
    notice,
    message,
    dirty,
    editing,
    commit,
    save,
    undo,
    discard,
    canUndo,
    manage,
    panel,
    mutation,
    conflict,
    busy,
    loading,
    failed,
  } = useMudReadings(latest);
  const fresh = !dirty && !data.rows.length && rows.length > 0;
  const errors = fresh
    ? 0
    : result.details.reduce(
        (total, d) => total + Object.keys(d.errors).length,
        0,
      );
  const missing = data.pits.filter((p) => !rows.some((r) => r.id === p.id));
  const error = mutation.error?.message;
  return (
    <section
      aria-label="Mud pits and systems"
      className="grid min-h-[80vh] grid-cols-1 content-start gap-5 bg-workspace p-3 text-[13px] text-foreground tabular-nums sm:p-5 xl:px-[34px] xl:pt-7 xl:pb-10 [&_button:enabled]:cursor-pointer"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[28px] font-semibold tracking-tight">
            Mud pits &amp; systems
          </h2>
          <p className="text-subtle">
            Daily readings · Only active pits on the loop contribute to
            circulation.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={busy || dirty}
            onClick={() => manage({ kind: "systems" })}
          >
            <FlaskConical />
            Mud systems
          </Button>
          <Button
            variant="outline"
            disabled={busy || dirty}
            onClick={() => manage({ kind: "pit" })}
          >
            <Plus />
            Add pit
          </Button>
          <Button
            variant="outline"
            disabled={busy || !canUndo}
            onClick={() => undo()}
          >
            <Undo2 />
            Undo
          </Button>
          <Button
            disabled={busy || !dirty || !result.change || conflict}
            onClick={save}
          >
            {busy ? <LoaderCircle className="animate-spin" /> : <Save />}Save
            readings
          </Button>
        </div>
      </header>
      <Summary {...result} />
      {(fresh || dirty || notice || error || conflict || errors > 0) && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          {fresh && (
            <p className="text-subtle">
              No readings saved for this date. Enter 0 for empty pits and
              confirm routing for active pits.
            </p>
          )}
          {dirty && (
            <>
              <strong className="text-primary">Unsaved preview</strong>
              <span>Save or discard before managing pits and systems.</span>
              <button
                type="button"
                className="underline"
                disabled={busy}
                onClick={discard}
              >
                Discard edits
              </button>
            </>
          )}
          {errors > 0 && (
            <span className="text-destructive" role="alert">
              {errors} {errors === 1 ? "error" : "errors"} · Check highlighted
              cells
            </span>
          )}
          {!panel && (
            <output className={error || conflict ? "text-destructive" : ""}>
              {error || (conflict ? "A newer version is available." : notice)}
            </output>
          )}
          {conflict && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (!dirty || confirm("Discard local readings and reload?")) {
                  discard();
                  window.location.reload();
                }
              }}
            >
              Reload latest
            </Button>
          )}
        </div>
      )}
      <div className="min-w-0" inert={busy}>
        <ReadingsTable
          {...{ rows, editing, dirty, commit, manage, message, missing }}
          details={result.details}
          systems={data.systems}
          date={data.date}
          select={(date) => {
            if (
              date !== data.date &&
              (!dirty || confirm("Discard daily edits and change report date?"))
            ) {
              discard();
              select(date);
            }
          }}
        />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Inventory inventory={result.inventory} />
        <Loop {...result} loading={loading} failed={failed} />
      </div>
      {panel && (
        <Management
          key={JSON.stringify(panel)}
          panel={panel}
          data={data}
          busy={busy}
          show={manage}
          save={mutation.mutate}
          error={error}
        />
      )}
    </section>
  );
}
