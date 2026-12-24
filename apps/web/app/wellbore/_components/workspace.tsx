"use client";

import type { Section } from "@dmr/validations/wellbore";
import { wellboreSchema } from "@dmr/validations/wellbore";
import { useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { focusCell } from "@/components/common/data-grid/editable-cell";
import { history } from "@/components/common/data-grid/grid";
import { LoadingWorkspace } from "@/components/common/engineering";
import { workspace } from "@/components/common/engineering-styles";
import { Button } from "@/components/ui/button";
import { useEditNavigation } from "@/hooks/use-edit-navigation";
import { useGridShortcuts } from "@/hooks/use-grid-shortcuts";
import { useEquipment } from "@/hooks/use-hydraulics";
import { useReportDate, useReportDateGuard } from "@/hooks/use-report-date";
import { useActiveWell } from "@/providers/active-well";
import { localDraftQuery, sectionsQuery } from "../_hooks/use-sections";
import { useWellboreForm } from "../_hooks/use-wellbore-form";
import { preview } from "../_lib/model";
import { Comparison, Summary } from "./metrics";
import { Schematic } from "./schematic";
import { Sections } from "./sections";

export function WellboreWorkspace() {
  const { wellId } = useActiveWell();
  const saved = useQuery(sectionsQuery(wellId));
  const draft = useQuery(localDraftQuery(wellId));
  const [date] = useReportDate();
  const day = useEquipment(saved.data ? date : "");
  const [stack] = useState(() => history<Section[]>());
  const [live, setLive] = useState<Section>();
  const [active, setActive] = useState("");
  const [message, setMessage] = useState("");
  const resetHistory = useCallback(() => {
    stack.clear();
    setLive(undefined);
    setMessage("");
  }, [stack]);
  const {
    form,
    notice,
    discard,
    baseline,
    editing,
    clearFeedback,
    serverErrors,
  } = useWellboreForm(saved.data, resetHistory);
  const rows = useStore(form.store, (s) => s.values.sections);
  const busy = useStore(form.store, (s) => s.isSubmitting);
  const dirty = useStore(form.store, (s) => !s.isDefaultValue);
  const displayRows = live
    ? rows.map((row) => (row.id === live.id ? live : row))
    : rows;
  const current = displayRows.find((r) => r.id === active) ?? displayRows[0];
  const data = preview(
    displayRows,
    day.data?.date === date ? day.data.snapshot : null,
  );
  const errors = new Map([...data.errors, ...serverErrors]);
  const previous =
    draft.data?.filter((d) => !baseline.sections.some((s) => s.id === d.id)) ??
    [];
  function commit(next: Section[], record = true) {
    const currentRows = form.state.values.sections;
    if (busy || currentRows === next) return;
    if (record) stack.record(currentRows);
    clearFeedback();
    form.setFieldValue("sections", next);
    setMessage("");
  }
  function add(source?: Section) {
    const row: Section = {
      section_type: "conductor",
      top_md: 0,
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
  useEditNavigation(dirty, busy);
  useGridShortcuts({ editing, busy, dirty, save, blocked: !saved.data });
  if (!saved.data)
    return (
      <div className="p-8">
        {saved.isError || saved.isPaused ? (
          <div className="space-y-3">
            <h2 className="text-xl font-semibold">Wellbore geometry</h2>
            <p role="alert">
              {saved.error?.message ?? "Offline. Reconnect and retry."}
            </p>
            <Button onClick={() => saved.refetch()}>
              Retry loading sections
            </Button>
          </div>
        ) : (
          <LoadingWorkspace />
        )}
      </div>
    );
  return (
    <section
      id="wellbore-sections"
      className={workspace}
      aria-label="Wellbore geometry"
    >
      <header className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-[28px] tracking-tight font-semibold">
            Wellbore geometry
          </h1>
          <p className="text-subtle">
            Actual and planned sections · Measured depth from surface
          </p>
        </div>
        <span className="text-subtle">{day.data?.well}</span>
      </header>
      <Summary data={data} />
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <strong>Current well geometry</strong>
        {day.isError && (
          <button type="button" onClick={() => day.refetch()}>
            Retry operating inputs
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
              discard={discard}
              stack={stack}
              add={add}
              save={save}
              busy={busy}
              dirty={dirty}
              commit={commit}
              errors={errors}
              message={setMessage}
              activate={setActive}
              editing={editing}
              setLive={setLive}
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
