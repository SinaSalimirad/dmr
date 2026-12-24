import type { Section } from "@dmr/validations/wellbore";
import {
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { Copy, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import { Reorder } from "motion/react";
import { type RefObject, useRef, useState } from "react";
import type { history } from "@/components/common/data-grid/grid";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { columns } from "../_lib/model";
import { SectionRow } from "./section-row";
import { card, cardFooter, cardHeader, cardTitle, checkbox } from "./styles";

const heading =
  "relative h-12 border-b border-border bg-workspace p-1 text-center text-xs font-semibold text-foreground";
const groupHeading = cn(heading, "h-[34px] border-l");
const definitions = columns.map(({ id }) => ({ id }));
export function Sections({
  rows,
  discard,
  stack,
  add,
  save,
  busy,
  dirty,
  commit,
  errors,
  message,
  activate,
  editing,
  setLive,
}: {
  rows: Section[];
  discard: () => void;
  stack: ReturnType<typeof history<Section[]>>;
  add: (source?: Section) => void;
  save: () => Promise<void>;
  busy: boolean;
  dirty: boolean;
  commit: (next: Section[], record?: boolean) => void;
  errors: Map<string, string>;
  message: (s: string) => void;
  activate: (id: string) => void;
  editing: RefObject<boolean>;
  setLive: (row: Section | undefined) => void;
}) {
  "use no memo";
  const dragRecorded = useRef(false);
  const [selection, set] = useState<RowSelectionState>({});
  const table = useReactTable({
    data: rows,
    columns: definitions,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection },
    onRowSelectionChange: set,
  });
  const selectedRows = table.getSelectedRowModel().rows;
  const count = selectedRows.length;
  const duplicateSource = count === 1 ? selectedRows[0].original : undefined;
  const model = table.getRowModel();
  return (
    <article
      className={cn(
        card,
        "[&_[data-slot=table-container]]:max-h-[49vh] [&_[data-slot=table-container]]:scroll-pt-[90px]",
      )}
    >
      <header className={cardHeader}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className={cardTitle}>Sections</h3>
          {dirty && <b className="text-xs text-primary">Unsaved preview</b>}
        </div>
        <div className="flex flex-wrap gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Delete selected sections"
            title="Delete selected sections"
            disabled={!count}
            onClick={() => {
              commit(rows.filter((r) => !selection[r.id]));
              set({});
            }}
          >
            <Trash2 />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Duplicate selected section"
            title="Duplicate selected section"
            disabled={!duplicateSource}
            onClick={() => {
              if (duplicateSource) add(duplicateSource);
            }}
          >
            <Copy />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Undo"
            title="Undo"
            disabled={busy || !stack.canUndo}
            onClick={() => commit(stack.undo(rows), false)}
          >
            <Undo2 />
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Redo"
            title="Redo"
            disabled={busy || !stack.canRedo}
            onClick={() => commit(stack.redo(rows), false)}
          >
            <Redo2 />
          </Button>
          <Separator
            orientation="vertical"
            className="mx-2 h-6 w-px self-center bg-subtle/70"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy || !dirty}
            onClick={discard}
          >
            Discard
          </Button>
          <Button
            size="sm"
            disabled={busy || !dirty || errors.size > 0}
            onClick={save}
          >
            {busy ? "Saving…" : "Save"}
          </Button>
        </div>
      </header>
      <Table
        aria-label="Wellbore sections"
        className="min-w-[890px] text-[13px] table-fixed border-separate border-spacing-0"
      >
        <colgroup>
          <col className="w-10" />
          <col className="w-9" />
          <col className="w-44" />
          <col span={9} />
        </colgroup>
        <TableHeader className="sticky top-0 z-3">
          <TableRow>
            <TableHead
              className={heading}
              rowSpan={2}
              aria-label="Move section"
            />
            <TableHead className={heading} rowSpan={2}>
              <input
                aria-label="Select all"
                className={checkbox}
                type="checkbox"
                disabled={!rows.length}
                checked={table.getIsAllRowsSelected()}
                ref={(n) => {
                  if (n) n.indeterminate = table.getIsSomeRowsSelected();
                }}
                onChange={table.getToggleAllRowsSelectedHandler()}
              />
            </TableHead>
            <TableHead className={cn(heading, "pl-2 text-left")} rowSpan={2}>
              Section type
            </TableHead>
            <TableHead
              className={cn(groupHeading, "bg-actual-surface text-primary")}
              colSpan={6}
              scope="colgroup"
            >
              Actual geometry
            </TableHead>
            <TableHead
              className={cn(groupHeading, "bg-planned-surface text-planned")}
              colSpan={3}
              scope="colgroup"
            >
              Planned geometry
            </TableHead>
          </TableRow>
          <TableRow>
            {columns.slice(1).map((c) => (
              <TableHead
                className={cn(
                  heading,
                  (c.id === "top_md" || c.id === "section_size") && "border-l",
                )}
                key={c.id}
              >
                {c.label}
                <span className="block text-[11px] font-normal text-subtle">
                  {c.unit}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <Reorder.Group
          as="tbody"
          axis="y"
          values={rows.map((r) => r.id)}
          onReorder={(ids) => {
            // A drag can cross several rows but should undo in one step.
            commit(
              ids.map((id) => model.rowsById[id].original),
              !dragRecorded.current,
            );
            dragRecorded.current = true;
          }}
        >
          {model.rows.map((r) => (
            <SectionRow
              key={r.id}
              rows={rows}
              index={r.index}
              selected={r.getIsSelected()}
              select={() => r.toggleSelected()}
              activate={() => activate(r.id)}
              editing={editing}
              setLive={setLive}
              commit={commit}
              errors={errors}
              message={message}
              endDrag={() => {
                dragRecorded.current = false;
              }}
              move={(offset) => {
                const to = r.index + offset;
                if (!rows[to]) return;
                const next = rows.slice();
                next.splice(r.index, 1);
                next.splice(to, 0, r.original);
                commit(next);
              }}
            />
          ))}
        </Reorder.Group>
      </Table>
      {!rows.length && (
        <p className="px-5 pt-4 text-subtle">
          Add a section to begin defining the well.
        </p>
      )}
      <button
        type="button"
        className="flex w-full items-center gap-2 px-5 py-4 font-medium text-primary hover:bg-workspace"
        onClick={() => add()}
      >
        <Plus size={16} />
        Add section
      </button>
      <footer className={cardFooter}>
        <span>
          {rows.length} section{rows.length === 1 ? "" : "s"} · {count} selected
        </span>
      </footer>
    </article>
  );
}
