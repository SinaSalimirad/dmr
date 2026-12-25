import { mudChange } from "@dmr/validations/mud";
import { useForm, useStore } from "@tanstack/react-form";
import { useEffect, useRef, useState } from "react";
import { focusCell } from "@/components/common/data-grid/editable-cell";
import { history } from "@/components/common/data-grid/grid";
import { useGridShortcuts } from "@/hooks/use-grid-shortcuts";
import { useReportDateGuard } from "@/hooks/use-report-date";

import {
  evaluate,
  type Group,
  groupReadings,
  includePit,
  initialRows,
  newSystem,
  type Panel,
  type Reading,
  reading,
  type SystemFields,
  unassigned,
} from "../_lib/readings";
import { type MudData, RevisionConflict, useSaveMudPits } from "./use-mud-pits";

// Keep the original revision with unsaved edits across client-side navigation.
const drafts = new Map<
  string,
  { data: MudData; rows: Reading[]; system?: SystemFields }
>();
export function useMudReadings(latest: MudData) {
  const key = JSON.stringify([latest.wellId, latest.date]);
  const [data, setData] = useState(() => drafts.get(key)?.data ?? latest);
  type Cell = { id: string; key: "volume" | "weight"; value: string };
  const [initial] = useState<{
    rows: Reading[];
    cell: Cell | null;
    system: SystemFields | null;
  }>(() => ({
    rows: drafts.get(key)?.rows ?? initialRows(data),
    cell: null,
    system: drafts.get(key)?.system ?? null,
  }));
  const form = useForm({ defaultValues: initial });
  const { rows, cell, system } = useStore(form.store, (state) => state.values);
  const current = cell
    ? rows.map((row) =>
        row.id === cell.id
          ? { ...row, [cell.key]: cell.value.trim() || null }
          : row,
      )
    : rows;
  function preview(id: string, key: Cell["key"], value?: string) {
    form.setFieldValue("cell", value === undefined ? null : { id, key, value });
  }
  type Selection = { kind: "system" | "pit"; id: string };
  const [selection, select] = useState<Selection | undefined>(() =>
    initial.system ? { kind: "system", id: initial.system.id } : undefined,
  );
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [stack] = useState(() => history<Reading[]>());
  const [notice, message] = useState("");
  const [panel, setPanel] = useState<Panel | null>(null);
  const editing = useRef(false);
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
  const result = evaluate(current, data.systems);
  const stored = system && data.systems.find((s) => s.id === system.id);
  const systems = !system
    ? data.systems
    : stored
      ? data.systems.map((s) => (s.id === system.id ? system : s))
      : [...data.systems, system];
  const groups = groupReadings(current, systems, result.details);
  const systemError =
    system && (!system.name.trim() || system.name.trim().length > 128)
      ? "Enter a name of up to 128 characters."
      : system &&
          data.systems.some(
            (s) => s.id !== system.id && s.name === system.name.trim(),
          )
        ? "This name already exists."
        : undefined;
  const pit =
    selection?.kind === "pit"
      ? current.find((r) => r.id === selection.id)
      : undefined;
  const group = groups.find(
    (g) => g.id === (pit ? (pit.system ?? unassigned) : selection?.id),
  );
  const isExpanded = (g: Group) => expanded[g.id] ?? g.id === groups[0]?.id;
  function toggle(g: Group) {
    select({ kind: "system", id: g.id });
    setExpanded({ ...expanded, [g.id]: !isExpanded(g) });
  }
  function reveal(row: Reading) {
    select({ kind: "pit", id: row.id });
    setExpanded((prev) => ({ ...prev, [row.system ?? unassigned]: true }));
    requestAnimationFrame(() => focusCell(row.id));
  }
  function assign(id: string, system: string | null) {
    const row = rows.find((r) => r.id === id);
    if (!row || busy || row.system === system) return;
    const next = { ...row, system };
    commit(rows.map((r) => (r.id === id ? next : r)));
    reveal(next);
  }
  const dirty = !!system || !isOriginal(current);
  function reset(next: MudData) {
    setData(next);
    // Keep the mount-time defaults stable when TanStack updates its options.
    form.reset(
      { rows: initialRows(next), cell: null, system: null },
      { keepDefaultValues: true },
    );
    stack.clear();
    drafts.delete(key);
    setPanel(null);
    message("");
  }
  function saved(next: MudData) {
    reset(next);
    if (system && !stored) {
      const created = next.systems.find(
        (s) => !data.systems.some((old) => old.id === s.id),
      );
      if (created) {
        select({ kind: "system", id: created.id });
        setExpanded((prev) => ({ ...prev, [created.id]: true }));
      }
      return;
    }
    if (panel?.kind !== "pit" || panel.id) return;
    const created = next.pits.find(
      (p) => !data.pits.some((old) => old.id === p.id),
    );
    if (!created) {
      message(
        "Configuration saved. Check the pit list before adding a daily reading.",
      );
      return;
    }
    const added = { ...reading(created), system: panel.systemId ?? null };
    const baseline = initialRows(next);
    // Configuration has its own revision. Undo only the draft addition.
    if (added.system || next.rows.length) {
      const updated = includePit(next, baseline, added);
      stack.record(baseline);
      form.setFieldValue("rows", updated);
      drafts.set(key, { data: next, rows: updated });
    }
    reveal(added);
    message("Physical pit saved. Complete the daily entry and save readings.");
  }
  const mutation = useSaveMudPits(data, saved);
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
  function editSystem(next: SystemFields) {
    if (busy || panel || (dirty && system?.id !== next.id)) return;
    if (!conflict) mutation.reset();
    message("");
    drafts.set(key, { data, rows, system: next });
    form.setFieldValue("system", next);
    select({ kind: "system", id: next.id });
  }
  function manage(p: Panel | null) {
    if (busy || (p && (dirty || panel))) return;
    if (p?.kind === "system" && !p.remove) {
      const next = p.id
        ? data.systems.find((s) => s.id === p.id)
        : newSystem(data.systems);
      if (!next) return;
      editSystem(next);
      if (!p.id) setExpanded((prev) => ({ ...prev, [next.id]: true }));
      requestAnimationFrame(() => focusCell(next.id));
      return;
    }
    if (p?.kind === "pit" && p.id) {
      const row = rows.find((r) => r.id === p.id);
      if (row)
        setExpanded((prev) => ({ ...prev, [row.system ?? unassigned]: true }));
    }
    if (!conflict) mutation.reset();
    message("");
    setPanel(p);
  }
  function commit(next: Reading[], record = true) {
    if (busy || panel || system || next === rows) return;
    if (record) stack.record(rows);
    if (!conflict) mutation.reset();
    if (isOriginal(next)) drafts.delete(key);
    else drafts.set(key, { data, rows: next });
    form.setFieldValue("rows", next);
    const previous = new Map(rows.map((row) => [row.id, row.system]));
    const moved = next.filter((row) => row.system !== previous.get(row.id));
    if (moved.length)
      setExpanded((prev) => ({
        ...prev,
        ...Object.fromEntries(moved.map((r) => [r.system ?? unassigned, true])),
      }));
    message("");
  }
  function undo(redo = false) {
    if (system) return;
    commit(redo ? stack.redo(rows) : stack.undo(rows), false);
  }
  async function save() {
    if (!dirty || busy || conflict || panel || systemError) return false;
    const change = system
      ? mudChange.safeParse({
          action: "system",
          id: stored?.id,
          name: system.name,
          type: system.type,
        }).data
      : result.change;
    if (!change) return false;
    try {
      await mutation.mutateAsync(change);
      return true;
    } catch {
      return false;
    }
  }
  function discard() {
    mutation.reset();
    reset(latest);
    select(undefined);
    setExpanded({});
  }
  useReportDateGuard({ dirty, busy: busy || !!panel, save, discard });
  useEffect(() => {
    if (
      !dirty &&
      !panel &&
      !editing.current &&
      !busy &&
      latest.revision !== data.revision
    ) {
      reset(latest);
    }
  });
  useGridShortcuts({
    editing,
    busy,
    dirty: dirty || !!panel,
    save,
    undo,
    blocked: !!panel,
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
    system,
    systems,
    systemError,
    editSystem,
    canUndo: !system && stack.canUndo,
    canRedo: !system && stack.canRedo,
    manage,
    panel,
    mutation,
    conflict,
    busy,
    preview,
    groups,
    group,
    pit,
    select,
    reveal,
    toggle,
    isExpanded,
    assign,
    current,
  };
}

export type Editor = ReturnType<typeof useMudReadings>;
