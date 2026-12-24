import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { EditorActions } from "@/components/common/hydraulics/editor-actions";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import type { Day } from "@/hooks/use-hydraulics";
import {
  type ReportDay,
  useOperatingEditor,
} from "../_hooks/use-operating-editor";
import { Inputs, Priorities } from "./inputs";
import { Intervals } from "./intervals";
import { Composition, Details, Summary } from "./outputs";
import { StringSchematic } from "./schematic";

export function Editor({
  latest,
  reload,
}: {
  latest: ReportDay;
  reload: () => Promise<{ data?: Day; isSuccess: boolean }>;
}) {
  const e = useOperatingEditor(latest);
  const [confirmSync, setConfirmSync] = useState(false);
  const [focus, setFocus] = useState(false);
  const [selected, select] = useState<string>();
  const active = e.result.rows.find((r) => r.id === selected)?.id;
  const blocked = e.busy || e.conflict || e.dirty;
  async function refresh() {
    if (
      e.dirty &&
      !confirm("Discard unsaved operating inputs and reload this report?")
    )
      return;
    e.setRefreshing(true);
    try {
      const response = await reload();
      if (response.isSuccess && response.data?.snapshot)
        e.reset({ ...response.data, snapshot: response.data.snapshot });
    } finally {
      e.setRefreshing(false);
    }
  }
  return (
    <>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">
            Drill string
          </h1>
          <p className="text-subtle">
            Operating depths and pipe dimensions for this report.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-subtle">{latest.well}</span>
          <Button
            variant="outline"
            disabled={blocked}
            onClick={() => setConfirmSync(true)}
          >
            <RefreshCw />
            Sync geometry
          </Button>
          <EditorActions
            editor={e}
            discard={e.conflict ? refresh : () => e.reset(latest)}
          />
        </div>
      </header>
      <Dialog open={confirmSync} onOpenChange={setConfirmSync}>
        <DialogContent
          data-theme="engineering"
          className="bg-background text-foreground"
        >
          <DialogTitle>Sync wellbore geometry?</DialogTitle>
          <DialogDescription>
            Replace the saved geometry for this report date with the current
            Wellbore configuration. Existing section priorities may be reset.
            Confirm that measured depths are in feet and bore diameters in
            inches.
          </DialogDescription>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmSync(false)}>
              Cancel
            </Button>
            <Button
              disabled={blocked}
              onClick={() => {
                setConfirmSync(false);
                e.sync(confirmSync);
              }}
            >
              Sync geometry
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div
        aria-live="polite"
        className="flex flex-wrap items-center gap-3 text-xs text-subtle empty:hidden"
      >
        {e.conflict ? (
          <>
            <span className="text-destructive">
              This report has changed. Reload the latest version before saving
              or syncing.
            </span>
            <Button variant="outline" onClick={refresh} disabled={e.busy}>
              Reload latest
            </Button>
          </>
        ) : e.error ? (
          <span className="text-destructive">{e.error.message}</span>
        ) : (
          e.notice
        )}
      </div>
      <Summary data={e.result} />
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 min-[1151px]:grid-cols-[minmax(0,7fr)_minmax(344px,3fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Inputs editor={e} />
          <Intervals
            data={e.result}
            active={active}
            select={(id) => {
              select(id);
              if (id === "pipe") setFocus(false);
            }}
          />
          <Composition data={e.result} />
          <Priorities editor={e} />
        </div>
        <StringSchematic
          focus={focus}
          setFocus={setFocus}
          data={e.result}
          sections={e.day.snapshot.sections}
          active={active}
          select={select}
        />
      </div>
      <Details data={e.result} />
    </>
  );
}
