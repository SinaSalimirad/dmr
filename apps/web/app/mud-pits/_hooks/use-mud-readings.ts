import { useEffect, useRef, useState } from "react";
import { history } from "@/components/common/data-grid/grid";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import type { Panel } from "../_components/management";
import { evaluate, initialRows, type Reading } from "../_lib/readings";
import { type MudData, RevisionConflict, useSaveMudPits } from "./use-mud-pits";

// Keep the original revision with unsaved edits across client-side navigation.
const drafts = new Map<string, { data: MudData; rows: Reading[] }>();
export function useMudReadings(latest: MudData) {
  const key = JSON.stringify([latest.well, latest.date]);
  const [data, setData] = useState(() => drafts.get(key)?.data ?? latest);
  const [rows, setRows] = useState(
    () => drafts.get(key)?.rows ?? initialRows(data),
  );
  const [stack] = useState(() => history<Reading[]>());
  const [notice, message] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const editing = useRef(false);
  const [saveRequested, requestSave] = useState(false);
  const hydraulic = useEquipment(data.date);
  const snapshot =
    hydraulic.isError || hydraulic.isFetching ? null : hydraulic.data?.snapshot;
  const result = evaluate(rows, data.systems, snapshot);
  const dirty = JSON.stringify(rows) !== JSON.stringify(initialRows(data));
  function reset(next: MudData) {
    setData(next);
    setRows(initialRows(next));
    stack.clear();
    drafts.delete(key);
    setPanel(null);
    message("");
  }
  const mutation = useSaveMudPits(data, reset);
  const success = mutation.isSuccess
    ? mutation.variables.action === "daily"
      ? "Readings saved."
      : mutation.variables.action.startsWith("remove")
        ? "Deleted."
        : "Configuration saved."
    : "";
  const busy = mutation.isPending;
  const conflict =
    mutation.error instanceof RevisionConflict ||
    data.revision !== latest.revision;
  function manage(p: Panel | null) {
    if (dirty || busy) return;
    mutation.reset();
    message("");
    setPanel(p);
  }
  function commit(next: Reading[], record = true) {
    if (busy || next === rows) return;
    if (record) stack.record(rows);
    if (!conflict) mutation.reset();
    if (JSON.stringify(next) === JSON.stringify(initialRows(data)))
      drafts.delete(key);
    else drafts.set(key, { data, rows: next });
    setRows(next);
    message("");
  }
  function undo(redo = false) {
    commit(redo ? stack.redo(rows) : stack.undo(rows), false);
  }
  async function save() {
    if (!dirty || busy || conflict || !result.change) return false;
    try {
      await mutation.mutateAsync(result.change);
      return true;
    } catch {
      return false;
    }
  }
  function discard() {
    mutation.reset();
    reset(latest);
  }
  useReportDateGuard({ dirty, busy: busy || !!panel, save, discard });
  useEffect(() => {
    if (
      !dirty &&
      !panel &&
      !editing.current &&
      !busy &&
      latest.revision !== data.revision
    )
      reset(latest);
  });
  useEffect(() => {
    if (saveRequested) {
      requestSave(false);
      save();
    }
  });
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || panel) return;
      if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (editing.current && document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
          requestSave(true);
        } else save();
      }
      if (
        e.key.toLowerCase() === "z" &&
        !editing.current &&
        !busy &&
        !(e.target instanceof HTMLInputElement)
      ) {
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
    data,
    result,
    notice: notice || success,
    message,
    editing,
    dirty,
    commit,
    save,
    undo,
    discard,
    canUndo: stack.canUndo,
    manage,
    panel,
    mutation,
    conflict,
    busy,
    loading: hydraulic.isLoading,
    failed: hydraulic.isError,
  };
}
