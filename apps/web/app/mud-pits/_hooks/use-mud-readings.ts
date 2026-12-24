import { useEffect, useRef, useState } from "react";
import { history } from "@/components/common/data-grid/grid";
import { useGridShortcuts } from "@/hooks/use-grid-shortcuts";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import type { Panel } from "../_components/management";
import { evaluate, initialRows, type Reading } from "../_lib/readings";
import { type MudData, RevisionConflict, useSaveMudPits } from "./use-mud-pits";

// Keep the original revision with unsaved edits across client-side navigation.
const drafts = new Map<string, { data: MudData; rows: Reading[] }>();
export function useMudReadings(latest: MudData) {
  const key = JSON.stringify([latest.wellId, latest.date]);
  const [data, setData] = useState(() => drafts.get(key)?.data ?? latest);
  const [rows, setRows] = useState(
    () => drafts.get(key)?.rows ?? initialRows(data),
  );
  const [stack] = useState(() => history<Reading[]>());
  const [notice, message] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const editing = useRef(false);
  const hydraulic = useEquipment(data.date);
  const snapshot =
    hydraulic.isError ||
    hydraulic.data?.date !== data.date ||
    hydraulic.data.wellId !== data.wellId
      ? null
      : hydraulic.data.snapshot;
  const baseline = initialRows(data);
  const isOriginal = (next: Reading[]) =>
    next.length === baseline.length &&
    next.every((row, i) => {
      const saved = baseline[i];
      return (
        row.id === saved.id &&
        row.volume === saved.volume &&
        row.weight === saved.weight &&
        row.system === saved.system &&
        row.status === saved.status &&
        row.in_loop === saved.in_loop
      );
    });
  const result = evaluate(rows, data.systems, snapshot);
  const dirty = !isOriginal(rows);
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
    if (isOriginal(next)) drafts.delete(key);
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
  useGridShortcuts({ editing, busy, dirty, save, undo, blocked: !!panel });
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
    failed: hydraulic.isError || hydraulic.isPaused,
  };
}
