import type { HydraulicRequest } from "@dmr/validations";
import { useForm, useStore } from "@tanstack/react-form";
import { useEffect, useState } from "react";
import { history } from "@/components/common/data-grid/grid";
import { useEditNavigation } from "@/hooks/use-edit-navigation";
import {
  type Day,
  HydraulicConflict,
  useSaveHydraulics,
} from "@/hooks/use-hydraulics";
import { useReportDateGuard } from "@/hooks/use-report-date";
import {
  changed,
  type Draft,
  initialDraft,
  preview,
  syncChange,
} from "../_lib/operating";

export type ReportDay = Day & { snapshot: NonNullable<Day["snapshot"]> };
export function useOperatingEditor(latest: ReportDay) {
  const [day, setDay] = useState(latest);
  const form = useForm({ defaultValues: initialDraft(day.snapshot) });
  const draft = useStore(form.store, (state) => state.values);
  const [stack] = useState(() => history<Draft>());
  const [notice, setNotice] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const mutation = useSaveHydraulics(day);
  const busy = mutation.isPending || refreshing;
  const dirty = changed(draft, day.snapshot);
  const conflict =
    !mutation.isPending &&
    (latest.revision !== day.revision ||
      mutation.error instanceof HydraulicConflict);
  const result = preview(draft, day.snapshot, day.rows);
  const canSave = dirty && !!result.change && !busy && !conflict;

  function reset(next: ReportDay) {
    setDay(next);
    form.reset(initialDraft(next.snapshot));
    stack.clear();
    mutation.reset();
    setNotice("");
  }
  function edit() {
    stack.record(form.state.values);
    setNotice("");
    if (!conflict) mutation.reset();
  }
  function undo(redo = false) {
    if (busy) return;
    const next = redo ? stack.redo(draft) : stack.undo(draft);
    if (next === draft) return;
    form.setFieldValue("inputs", next.inputs);
    setNotice("");
    if (!conflict) mutation.reset();
  }
  async function submit(change: HydraulicRequest["change"] | null) {
    if (!change || busy || conflict) return false;
    try {
      const next = await mutation.mutateAsync(change);
      if (!next.snapshot) return false;
      reset({ ...next, snapshot: next.snapshot });
      setNotice(
        change.area === "geometry" ? "Geometry synced." : "Changes saved.",
      );
      return true;
    } catch {
      return false;
    }
  }
  const save = () => submit(canSave ? result.change : null);
  useEditNavigation(dirty, busy);
  useReportDateGuard({ dirty, busy, save, discard: () => reset(latest) });
  useEffect(() => {
    if (!busy && !dirty && day.revision !== latest.revision) reset(latest);
  });
  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    function keys(event: KeyboardEvent) {
      if (
        !(event.ctrlKey || event.metaKey) ||
        document.querySelector(
          '[role="dialog"], [role="alertdialog"],dialog[open]',
        )
      )
        return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
      }
      if (event.key.toLowerCase() === "z") {
        event.preventDefault();
        undo(event.shiftKey);
      }
    }
    if (dirty || busy) {
      window.addEventListener("beforeunload", warn);
    }
    window.addEventListener("keydown", keys);
    return () => {
      window.removeEventListener("beforeunload", warn);

      window.removeEventListener("keydown", keys);
    };
  });
  return {
    day,
    form,
    edit,
    result,
    dirty,
    conflict,
    busy,
    canSave,
    save,
    undo,
    canUndo: stack.canUndo,
    notice,
    error: mutation.error,
    reset,
    setRefreshing,
    sync: (confirmed: boolean) => submit(syncChange(dirty, confirmed)),
  };
}
export type OperatingEditor = ReturnType<typeof useOperatingEditor>;
