import type { PumpDraft } from "@dmr/calculations";
import { useForm, useStore } from "@tanstack/react-form";
import { useEffect, useRef, useState } from "react";
import { focusCell } from "@/components/common/data-grid/editable-cell";
import { history } from "@/components/common/data-grid/grid";
import { useGridShortcuts } from "@/hooks/use-grid-shortcuts";
import {
  type Day,
  HydraulicConflict,
  useSaveHydraulics,
} from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import { changed, edit, insert, preview } from "../_lib/pumps";

export type PumpDay = Day & { snapshot: NonNullable<Day["snapshot"]> };
type CellEdit = { index: number; key: keyof PumpDraft; text: string };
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
  const key = JSON.stringify([latest.wellId, latest.date]);
  const [day, setDay] = useState(() => drafts.get(key)?.day ?? latest);
  const defaultValues: { rows: PumpDraft[]; cell: CellEdit | null } = {
    rows: drafts.get(key)?.rows ?? day.snapshot.pumps,
    cell: null,
  };
  const form = useForm({ defaultValues });
  const { rows, cell } = useStore(form.store, (state) => state.values);
  // Only the active cell is provisional until the grid commits or cancels it.
  const current = cell ? edit(rows, cell.index, cell.key, cell.text) : rows;
  const [stack] = useState(() => history<PumpDraft[]>());
  const [notice, message] = useState("");
  const [active, select] = useState<string>();
  const editing = useRef(false);
  const mutation = useSaveHydraulics(day);
  const [reloading, setReloading] = useState(false);
  const busy = mutation.isPending || reloading;
  const result = preview(current, day.snapshot, day.rows);
  const selected =
    result.details.find((p) => p.row.id === active) ??
    result.routed[0] ??
    result.details[0];
  const dirty = changed(current, day.snapshot.pumps);
  const conflict =
    !mutation.isPending &&
    hasConflict(day.revision, latest.revision, mutation.error);
  const canSave = dirty && result.valid && !busy && !conflict;

  function reset(next: PumpDay) {
    drafts.delete(key);
    setDay(next);
    form.reset({ rows: next.snapshot.pumps, cell: null });
    stack.clear();
    mutation.reset();
    message("");
  }
  function commit(next: PumpDraft[], record = true) {
    if (busy || rows === next) return;
    if (record) stack.record(rows);
    if (!conflict) mutation.reset();
    form.setFieldValue("rows", next);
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
  });
  useGridShortcuts({ editing, busy, dirty, save, undo });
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
    previewCell(index: number, key: keyof PumpDraft, text?: string) {
      form.setFieldValue(
        "cell",
        text === undefined ? null : { index, key, text },
      );
    },
  };
}
export type Editor = ReturnType<typeof usePumpEditor>;
