import type { PumpDraft } from "@dmr/calculations";
import { useEffect, useRef, useState } from "react";
import { focusCell } from "@/components/common/data-grid/editable-cell";
import { history } from "@/components/common/data-grid/grid";
import {
  type Day,
  HydraulicConflict,
  useSaveHydraulics,
} from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import { changed, insert, preview } from "../_lib/pumps";

export type PumpDay = Day & { snapshot: NonNullable<Day["snapshot"]> };
type Draft = { day: PumpDay; rows: PumpDraft[] };
// Retain the original revision when navigating away from a dirty date.
const drafts = new Map<string, Draft>();
export function hasConflict(
  original: string,
  latest: string,
  error: Error | null,
) {
  return original !== latest || error instanceof HydraulicConflict;
}

export function usePumpEditor(latest: PumpDay) {
  const key = JSON.stringify([latest.well, latest.date]);
  const [day, setDay] = useState(() => drafts.get(key)?.day ?? latest);
  const [rows, setRows] = useState<PumpDraft[]>(
    () => drafts.get(key)?.rows ?? day.snapshot.pumps,
  );
  const [live, setLive] = useState<PumpDraft[]>();
  const [stack] = useState(() => history<PumpDraft[]>());
  const [notice, message] = useState("");
  const [active, select] = useState<string>();
  const [saveRequested, requestSave] = useState(false);
  const editing = useRef(false);
  const mutation = useSaveHydraulics(day);
  const [reloading, setReloading] = useState(false);
  const busy = mutation.isPending || reloading;
  const result = preview(live ?? rows, day.snapshot, day.rows);
  const selected =
    result.details.find((p) => p.row.id === active) ??
    result.routed[0] ??
    result.details[0];
  const dirty = changed(live ?? rows, day.snapshot.pumps);
  const conflict =
    !mutation.isPending &&
    hasConflict(day.revision, latest.revision, mutation.error);
  const canSave = dirty && result.valid && !busy && !conflict;

  function reset(next: PumpDay) {
    drafts.delete(key);
    setDay(next);
    setRows(next.snapshot.pumps);
    setLive(undefined);
    stack.clear();
    mutation.reset();
    message("");
  }
  function commit(next: PumpDraft[], record = true) {
    if (busy || rows === next) return;
    if (record) stack.record(rows);
    if (!conflict) mutation.reset();
    setRows(next);
    if (!changed(next, day.snapshot.pumps)) drafts.delete(key);
    else drafts.set(key, { day, rows: next });
    message("");
  }
  function add(index?: number) {
    const { row, next } = insert(rows, index);
    commit(next);
    select(row.id);
    requestAnimationFrame(() => focusCell(row.id));
  }
  function undo(redo = false) {
    if (!busy) commit(redo ? stack.redo(rows) : stack.undo(rows), false);
  }
  async function save() {
    if (!canSave) return false;
    try {
      const next = await mutation.mutateAsync({
        area: "pumps",
        rows: result.pumps,
      });
      if (!next.snapshot) return false;
      reset({ ...next, snapshot: next.snapshot });
      message("Changes saved.");
      return true;
    } catch {
      return false;
    }
  }
  useReportDateGuard({ dirty, busy, save, discard: () => reset(latest) });
  useEffect(() => {
    if (!dirty && !busy && !editing.current && latest.revision !== day.revision)
      reset(latest);
    if (saveRequested) {
      requestSave(false);
      save();
    }
  });
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editing.current && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
        requestSave(true);
      } else if (e.key.toLowerCase() === "z" && !editing.current) {
        e.preventDefault();
        undo(e.shiftKey);
      }
    }
    function warn(e: BeforeUnloadEvent) {
      if (dirty || editing.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("keydown", keys);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("keydown", keys);
      window.removeEventListener("beforeunload", warn);
    };
  });
  return {
    rows,
    selected,
    select,
    result,
    dirty,
    conflict,
    canSave,
    busy,
    setReloading,
    notice,
    message,
    editing,
    commit,
    add,
    undo,
    canUndo: stack.canUndo,
    save,
    reset,
    error: mutation.error,
    setLive,
  };
}
export type Editor = ReturnType<typeof usePumpEditor>;
