import type { BhaDraft } from "@dmr/calculations";
import { useEffect, useRef, useState } from "react";
import { focusCell } from "@/components/common/data-grid/editable-cell";
import { history } from "@/components/common/data-grid/grid";
import { newBha, newComponent } from "@/components/common/hydraulics/drafts";
import { useGridShortcuts } from "@/hooks/use-grid-shortcuts";
import {
  type Day,
  HydraulicConflict,
  useSaveHydraulics,
} from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import { changed, preview } from "../_lib/assembly";

export type BhaDay = Day & { snapshot: NonNullable<Day["snapshot"]> };
type Draft = { day: BhaDay; rows: BhaDraft[] };
// Retain the original revision when navigating away from a dirty date.
const drafts = new Map<string, Draft>();
export function hasConflict(
  original: string,
  latest: string,
  error: Error | null,
) {
  return original !== latest || error instanceof HydraulicConflict;
}

export function useBhaEditor(latest: BhaDay) {
  const key = JSON.stringify([latest.wellId, latest.date]);
  const [day, setDay] = useState(() => drafts.get(key)?.day ?? latest);
  const [rows, setRows] = useState<BhaDraft[]>(
    () => drafts.get(key)?.rows ?? day.snapshot.bha,
  );
  const [live, setLive] = useState<BhaDraft[]>();
  const [stack] = useState(() => history<BhaDraft[]>());
  const [notice, message] = useState("");
  const [active, select] = useState(rows[0]?.id);
  const editing = useRef(false);
  const mutation = useSaveHydraulics(day);
  const [reloading, setReloading] = useState(false);
  const busy = mutation.isPending || reloading;
  const result = preview(live ?? rows, day.snapshot, day.rows);

  const [componentId, setComponent] = useState<string>();
  const [collapsed, setCollapsed] = useState<string>();
  const [conversion, setConversion] = useState<BhaDraft>();
  const index = Math.max(
    0,
    rows.findIndex((t) => t.id === active),
  );
  const tool = rows[index];
  const expanded = tool?.geometry_mode === "detailed" && collapsed !== tool.id;
  const part = expanded
    ? tool.components.find((c) => c.id === componentId)
    : undefined;
  function activate(id: string, component?: string) {
    select(id);
    setCollapsed(undefined);
    setComponent(component);
  }
  function reveal(id: string) {
    const parent = rows.find(
      (t) => t.id === id || t.components.some((c) => c.id === id),
    );
    if (!parent) return;
    activate(parent.id, id === parent.id ? undefined : id);
    requestAnimationFrame(() => focusCell(id));
  }
  const dirty = changed(live ?? rows, day.snapshot.bha);
  const conflict =
    !mutation.isPending &&
    hasConflict(day.revision, latest.revision, mutation.error);
  const canSave = dirty && result.valid && !busy && !conflict;

  function reset(next: BhaDay) {
    drafts.delete(key);
    setDay(next);
    setRows(next.snapshot.bha);
    setLive(undefined);
    stack.clear();
    mutation.reset();
    message("");
  }
  function commit(next: BhaDraft[], record = true) {
    if (busy || rows === next) return;
    if (record) stack.record(rows);
    if (!next.some((t) => t.id === active)) select(next[0]?.id);
    if (!conflict) mutation.reset();
    setRows(next);
    if (!changed(next, day.snapshot.bha)) drafts.delete(key);
    else drafts.set(key, { day, rows: next });
    message("");
  }

  function replace(row: BhaDraft) {
    return rows.map((t) => (t.id === row.id ? row : t));
  }
  function add() {
    const row = newBha();
    commit([...rows, row]);
    activate(row.id);
    requestAnimationFrame(() => focusCell(row.id));
  }
  function addComponent() {
    const component = newComponent();
    commit(replace({ ...tool, components: [...tool.components, component] }));
    activate(tool.id, component.id);
    requestAnimationFrame(() => focusCell(component.id));
  }
  function undo(redo = false) {
    if (!busy) commit(redo ? stack.redo(rows) : stack.undo(rows), false);
  }
  async function save() {
    if (!canSave) return false;
    try {
      const next = await mutation.mutateAsync({
        area: "bha",
        rows: result.bha,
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
  useGridShortcuts({ editing, busy, dirty, save, undo, blocked: !!conversion });
  return {
    rows,
    day,
    tool,
    index,
    expanded,
    part,
    activate,
    setCollapsed,
    conversion,
    setConversion,
    reveal,
    replace,
    addComponent,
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
export type Editor = ReturnType<typeof useBhaEditor>;
