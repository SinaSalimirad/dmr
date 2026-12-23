"use client";
import type { Section } from "@dmr/validations/wellbore";
import { wellboreSchema } from "@dmr/validations/wellbore";
import { useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { LoaderCircle, Plus, Save, Undo2 } from "lucide-react";

import { useEffect, useRef, useState } from "react";
import { focusCell } from "@/components/common/data-grid/editable-cell";
import { history } from "@/components/common/data-grid/grid";
import { Button } from "@/components/ui/button";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate, useReportDateGuard } from "@/hooks/use-report-date";
import { reportDate } from "@/lib/report-date";
import { cn } from "@/lib/utils";
import { localDraftQuery, sectionsQuery } from "../_hooks/use-sections";
import { useWellboreForm } from "../_hooks/use-wellbore-form";
import { preview } from "../_lib/model";
import { Comparison, Summary } from "./metrics";
import { Schematic } from "./schematic";
import { Sections } from "./sections";

export function WellboreWorkspace() {
  const saved = useQuery(sectionsQuery);
  const draft = useQuery(localDraftQuery);
  const [date] = useReportDate();
  const day = useEquipment(saved.data ? date : "");
  const [active, setActive] = useState("");
  const [message, setMessage] = useState("");
  const [stack] = useState(() => history<Section[]>());
  const {
    form,
    notice,
    discard,
    baseline,
    editing,
    clearFeedback,
    serverErrors,
  } = useWellboreForm(saved.data, () => {
    stack.clear();
    setMessage("");
  });
  const rows = useStore(form.store, (s) => s.values.sections);
  const busy = useStore(form.store, (s) => s.isSubmitting);
  const dirty = useStore(form.store, (s) => !s.isDefaultValue);
  const current = rows.find((r) => r.id === active) ?? rows[0];
  const data = preview(rows, day.data?.snapshot);
  const errors = new Map([...data.errors, ...serverErrors]);
  const previous =
    draft.data?.filter((d) => !baseline.sections.some((s) => s.id === d.id)) ??
    [];
  const drag = useRef<Section[] | null>(null);
  function commit(next: Section[], record = true) {
    if (busy) return;
    const before = form.state.values.sections;
    if (before === next) return;
    if (record && !drag.current) stack.record(before);
    clearFeedback();
    form.setFieldValue("sections", next);
    setMessage("");
  }
  function undo(redo = false) {
    const before = form.state.values.sections;
    commit(redo ? stack.redo(before) : stack.undo(before), false);
  }
  function add(source?: Section) {
    const row: Section = {
      section_type: "conductor",
      ...source,
      id: crypto.randomUUID(),
    };
    commit([...form.state.values.sections, row]);
    setActive(row.id);
    requestAnimationFrame(() => focusCell(row.id));
  }
  async function save() {
    if (form.state.isSubmitting || form.state.isDefaultValue || !saved.data)
      return;
    if (!wellboreSchema.safeParse(form.state.values).success) {
      document
        .querySelector<HTMLElement>("#wellbore-sections td[aria-invalid=true]")
        ?.focus();
      return;
    }
    await form.handleSubmit();
  }
  useReportDateGuard({
    busy,
    dirty,
    discard,
    save: async () => {
      await save();
      return form.state.isDefaultValue;
    },
  });
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || busy || !saved.data) return;
      const key = e.key.toLowerCase();
      if (key === "s") {
        e.preventDefault();
        if (editing.current && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
        save();
      }
      if (key === "z" && !editing.current) {
        e.preventDefault();
        undo(e.shiftKey);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  if (!saved.data)
    return (
      <div className="p-8">
        {saved.isError ? (
          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Wellbore geometry</h2>
            <p role="alert">{saved.error.message}</p>
            <Button onClick={() => saved.refetch()}>
              Retry loading sections
            </Button>
          </div>
        ) : (
          "Loading sections…"
        )}
      </div>
    );
  return (
    <section
      id="wellbore-sections"
      className={cn(
        "grid min-h-[80vh] grid-cols-1 content-start gap-5 bg-workspace text-[13px] text-foreground tabular-nums",
        "p-3 min-[601px]:p-[18px] min-[1151px]:px-[34px] min-[1151px]:pt-7 min-[1151px]:pb-10",
        "[&_button:enabled]:cursor-pointer [&_button:enabled:hover]:brightness-93",
      )}
      aria-label="Wellbore geometry"
    >
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-[28px] tracking-tight font-semibold">
            Wellbore geometry
          </h2>
          <p className="text-subtle">
            Actual and planned sections · Measured depth from surface
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" disabled={busy} onClick={() => add()}>
            <Plus />
            Add section
          </Button>
          <Button
            variant="outline"
            disabled={busy || !stack.canUndo}
            onClick={() => undo()}
          >
            <Undo2 />
            Undo
          </Button>
          <Button disabled={busy || !dirty || errors.size > 0} onClick={save}>
            {busy ? <LoaderCircle className="animate-spin" /> : <Save />}Save
            changes
          </Button>
        </div>
      </header>
      <Summary data={data} />
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <strong>Current well geometry</strong> · Operating inputs{" "}
        {date && reportDate(date)}
        {day.isError ? (
          <button type="button" onClick={() => day.refetch()}>
            Retry operating inputs
          </button>
        ) : day.isLoading ? (
          "Loading…"
        ) : !day.data?.snapshot ? (
          "No report inputs"
        ) : null}
        {dirty && <b className="text-primary">Unsaved preview</b>}
        {dirty && (
          <button type="button" disabled={busy} onClick={discard}>
            Discard changes
          </button>
        )}
        {!dirty && previous.length > 0 && (
          <button type="button" onClick={() => commit([...rows, ...previous])}>
            Load local draft
          </button>
        )}
        {draft.isError && "Cannot read local draft."}
        {saved.isError && "Refresh failed. Showing local values."}
        {errors.size > 0 && (
          <span role="alert" className="text-sm text-destructive">
            {errors.size} {errors.size === 1 ? "error" : "errors"}
          </span>
        )}
        <output>{message || notice || data.warning}</output>
      </div>
      <div className="grid grid-cols-1 items-start gap-5 min-[1151px]:grid-cols-[minmax(0,72fr)_minmax(325px,28fr)]">
        <div className="space-y-5 min-w-0">
          <div inert={busy}>
            <Sections
              key={JSON.stringify(baseline.versions)}
              rows={rows}
              current={current}
              add={add}
              commit={commit}
              errors={errors}
              message={setMessage}
              activate={setActive}
              editing={editing}
              startDrag={() => {
                drag.current = rows;
              }}
              endDrag={() => {
                if (drag.current && drag.current !== form.state.values.sections)
                  stack.record(drag.current);
                drag.current = null;
                setMessage(
                  "Display order only · Saved sections are sorted by top MD.",
                );
              }}
            />
          </div>
          <Comparison row={current} />
        </div>
        <Schematic
          data={data}
          active={current?.id}
          select={(id) => {
            setActive(id);
            focusCell(id);
          }}
        />
      </div>
    </section>
  );
}
