"use client";

import { useField, useStore } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import {
  flexRender,
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { Check, Layers, Plus, Trash2, Undo2 } from "lucide-react";
import { Reorder } from "motion/react";
import { Suspense, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { localDraftQuery, sectionsQuery } from "./queries";
import { actual, planned, SectionRow } from "./section-row";
import { useWellboreForm } from "./use-wellbore-form";

const columns = [
  { id: "section_type" },
  ...[...actual, ...planned].map(([key, title]) => ({
    id: key,
    header: title,
  })),
];

export default function WellborePage() {
  return (
    <Suspense fallback={<p className="p-3 sm:p-6">Loading sections…</p>}>
      <Wellbore />
    </Suspense>
  );
}

function Wellbore() {
  "use no memo";
  const [selection, setSelection] = useState<RowSelectionState>({});
  const localDraft = useQuery(localDraftQuery);
  const saved = useQuery(sectionsQuery);
  const { form, notice, discard, loadDraft, baseline } = useWellboreForm(
    saved.data,
    () => setSelection({}),
  );
  const ready = !!saved.data;
  const savedIds = new Set(baseline.sections.map((row) => row.id));
  const previous =
    localDraft.data?.filter((row) => !savedIds.has(row.id)) ?? [];
  const sections = useField({ form, name: "sections", mode: "array" });
  const table = useReactTable({
    data: sections.state.value,
    columns,
    getRowId: (section) => section.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection },
    onRowSelectionChange: setSelection,
  });
  const rows = table.getRowModel().rows;
  const count = table.getSelectedRowModel().rows.length;
  const submitting = useStore(form.store, (state) => state.isSubmitting);
  const dirty = useStore(form.store, (state) => !state.isDefaultValue);
  const pendingDeletes = baseline.sections.filter(
    (row) => !table.getRowModel().rowsById[row.id],
  ).length;
  const errorCount = useStore(
    form.store,
    (state) =>
      Object.values(state.fieldMeta).filter((meta) => meta?.errors.length)
        .length,
  );

  function addSection() {
    sections.pushValue({
      id: crypto.randomUUID(),
      section_type: "conductor",
    });
  }

  function deleteSelected() {
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i].getIsSelected())
        void form.removeFieldValue("sections", i, { dontValidate: true });
    }
    setSelection({});
    void form.validate("blur");
  }

  function move(from: number, to: number) {
    if (from < 0 || to < 0 || to >= rows.length || from === to) return;
    sections.moveValue(from, to);
    void form.validate("blur");
  }
  const ids = rows.map((row) => row.id);
  return (
    <section
      id="wellbore-sections"
      aria-label="Wellbore"
      className="min-w-0 space-y-3 p-3 font-sans sm:p-6"
    >
      {localDraft.isError && (
        <p role="alert">Could not read the previous local draft.</p>
      )}
      {saved.isPending && <p>Loading sections…</p>}
      {saved.isError && (
        <Button variant="outline" onClick={() => void saved.refetch()}>
          Retry loading sections
        </Button>
      )}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!ready || submitting}
            onClick={addSection}
          >
            <Plus />
            Add Section
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={!count || submitting}
            onClick={deleteSelected}
          >
            <Trash2 />
            Delete{count > 0 && ` (${count})`}
          </Button>
          {ready && !dirty && previous.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => loadDraft(previous)}
            >
              Load local draft
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {errorCount > 0 && (
            <span role="alert" className="text-sm text-destructive">
              {errorCount} {errorCount === 1 ? "error" : "errors"}
            </span>
          )}
          <output className="mr-2 text-xs text-foreground/60">
            {submitting
              ? "Saving…"
              : notice ||
                (pendingDeletes
                  ? `${pendingDeletes} pending deletion`
                  : dirty
                    ? "Unsaved changes"
                    : "Edit cells directly")}
          </output>
          <Button
            size="sm"
            variant="ghost"
            disabled={!dirty || submitting}
            onClick={discard}
          >
            <Undo2 />
            Discard
          </Button>
          <Button
            size="sm"
            className="bg-blue-600 text-white hover:bg-blue-700"
            disabled={!ready || !dirty || submitting}
            onClick={() => void form.handleSubmit()}
          >
            <Check />
            Save Changes
          </Button>
        </div>
      </header>
      <div className="overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
        <Table
          aria-label="Wellbore sections"
          className="min-w-328 table-fixed border-separate border-spacing-0 [&_th]:border-b [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_tbody_tr:not(:last-child)_td]:border-b [&_th]:border-slate-300 [&_td]:border-slate-300 dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700"
        >
          <colgroup>
            <col className="w-11" />
            <col className="w-20" />
            <col className="w-52" />
            <col span={actual.length + planned.length} />
          </colgroup>
          <TableHeader className="bg-muted/70 text-xs">
            <TableRow>
              <TableHead rowSpan={2} aria-label="Reorder" />
              <TableHead rowSpan={2}>
                <div className="flex items-center justify-center gap-2">
                  <input
                    type="checkbox"
                    aria-label="Select all sections"
                    className="size-4 align-middle accent-blue-600"
                    disabled={!rows.length}
                    checked={table.getIsAllRowsSelected()}
                    ref={(node) => {
                      if (node)
                        node.indeterminate = table.getIsSomeRowsSelected();
                    }}
                    onChange={table.getToggleAllRowsSelectedHandler()}
                  />
                  <span className="w-5 text-center">#</span>
                </div>
              </TableHead>
              <TableHead rowSpan={2}>Section type</TableHead>
              <TableHead
                scope="colgroup"
                className="text-center"
                colSpan={actual.length}
              >
                Actual geometry
              </TableHead>
              <TableHead
                scope="colgroup"
                className="text-center"
                colSpan={planned.length}
              >
                Planned geometry
              </TableHead>
            </TableRow>
            <TableRow>
              {table
                .getFlatHeaders()
                .slice(1)
                .map((header) => (
                  <TableHead key={header.id} className="h-9 text-center">
                    {flexRender(
                      header.column.columnDef.header,
                      header.getContext(),
                    )}
                  </TableHead>
                ))}
            </TableRow>
          </TableHeader>
          <Reorder.Group
            as="tbody"
            axis="y"
            inert={submitting || undefined}
            values={ids}
            onReorder={(next) => {
              // Motion swaps adjacent rows each time the handle crosses a midpoint.
              const from = ids.findIndex((id, index) => id !== next[index]);
              if (from >= 0) move(from, next.indexOf(ids[from]));
            }}
          >
            {rows.map((row, index) => (
              <SectionRow
                key={row.id}
                id={row.id}
                index={index}
                number={index + 1}
                selected={row.getIsSelected()}
                onSelect={() => row.toggleSelected()}
                form={form}
                onMove={(offset) => move(index, index + offset)}
              />
            ))}
          </Reorder.Group>
        </Table>
        {ready && !rows.length && (
          <Empty className="px-4 py-12">
            <EmptyHeader>
              <EmptyMedia
                variant="icon"
                className="bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
              >
                <Layers aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No wellbore sections</EmptyTitle>
              <EmptyDescription className="text-foreground/60">
                {pendingDeletes
                  ? "Save changes to delete the selected sections, or discard to restore them."
                  : "Add your first section to define the wellbore geometry."}
              </EmptyDescription>
            </EmptyHeader>
            <Button
              size="sm"
              className="bg-blue-600 text-white hover:bg-blue-700"
              disabled={submitting}
              onClick={addSection}
            >
              <Plus /> Add Section
            </Button>
          </Empty>
        )}
      </div>
    </section>
  );
}
