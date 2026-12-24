import type { BhaDraft } from "@dmr/calculations";
import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  changed,
  componentColumns,
  duplicate,
  preview,
  toolColumns,
} from "../_lib/assembly";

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
  const committed = useMemo(
    () => preview(rows, day.snapshot, day.rows),
    [rows, day],
  );
  const result = live ? preview(live, day.snapshot, day.rows) : committed;

  // Tie feedback to the fields that failed Save, even when rows are reordered.
  const [failedFields, setFailedFields] = useState<Map<string, Set<string>>>();
  const visibleErrors = result.tools.map(({ errors }, index) => {
    const fields = failedFields?.get(rows[index].id);
    return Object.fromEntries(
      Object.entries(errors).filter(([field]) => fields?.has(field)),
    );
  });

  const [componentId, setComponent] = useState<string>();
  const [expandedIds, setExpandedIds] = useState(() => {
    const first = rows.find((row) => row.geometry_mode === "detailed");
    return new Set(first ? [first.id] : []);
  });
  const [conversion, setConversion] = useState<BhaDraft>();
  const index = Math.max(
    0,
    rows.findIndex((t) => t.id === active),
  );
  const tool = rows[index];
  function isExpanded(row: BhaDraft) {
    return row.geometry_mode === "detailed" && expandedIds.has(row.id);
  }
  function setExpanded(id: string, open: boolean) {
    setExpandedIds((previous) => {
      if (previous.has(id) === open) return previous;
      const next = new Set(previous);
      if (open) next.add(id);
      else next.delete(id);
      return next;
    });
  }
  const part =
    tool && isExpanded(tool)
      ? tool.components.find((c) => c.id === componentId)
      : undefined;
  function activate(id: string, component?: string) {
    select(id);
    if (component) setExpanded(id, true);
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
  const canSave = dirty && !busy && !conflict;

  function reset(next: BhaDay) {
    drafts.delete(key);
    setFailedFields(undefined);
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
    if (!changed(next, day.snapshot.bha)) {
      drafts.delete(key);
      setFailedFields(undefined);
    } else drafts.set(key, { day, rows: next });
    message("");
  }

  function replace(row: BhaDraft) {
    return rows.map((t) => (t.id === row.id ? row : t));
  }
  function add(source?: BhaDraft) {
    const row = source ? duplicate(source) : newBha();
    commit([...rows, row]);
    activate(row.id);
    if (row.geometry_mode === "detailed") setExpanded(row.id, true);
    requestAnimationFrame(() => focusCell(row.id));
  }
  function addComponent(parent: BhaDraft) {
    const component = newComponent();
    commit(
      replace({ ...parent, components: [...parent.components, component] }),
    );
    activate(parent.id, component.id);
    requestAnimationFrame(() => focusCell(component.id));
  }
  function undo(redo = false) {
    if (!busy) commit(redo ? stack.redo(rows) : stack.undo(rows), false);
  }
  function showValidationErrors() {
    const failed = new Map<string, Set<string>>();
    const expanded = new Set(expandedIds);
    let first: { id: string; col: number } | undefined;
    result.tools.forEach(({ errors }, index) => {
      const fields = Object.keys(errors);
      if (!fields.length) return;
      const row = rows[index];
      failed.set(row.id, new Set(fields));
      if (row.geometry_mode === "detailed") expanded.add(row.id);
      if (first) return;
      const component = row.components.find((part) =>
        componentColumns.some(
          ({ id }) => errors[`components.${part.id}.${id}`],
        ),
      );
      const col = component
        ? componentColumns.findIndex(
            ({ id }) => errors[`components.${component.id}.${id}`],
          )
        : toolColumns.findIndex(({ id }) => errors[id]);
      first = { id: component?.id ?? row.id, col: Math.max(0, col) };
    });
    setFailedFields(failed);
    setExpandedIds(expanded);
    requestAnimationFrame(() => {
      if (first) focusCell(first.id, first.col);
    });
  }
  async function save() {
    if (!canSave) return false;
    if (!result.valid) {
      showValidationErrors();
      return false;
    }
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
    isExpanded,
    part,
    activate,
    setExpanded,
    conversion,
    setConversion,
    reveal,
    replace,
    addComponent,
    result,
    visibleErrors,
    committedAssembly: committed.assembly,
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
    stack,
    save,
    reset,
    error: mutation.error,
    setLive,
  };
}
export type Editor = ReturnType<typeof useBhaEditor>;
