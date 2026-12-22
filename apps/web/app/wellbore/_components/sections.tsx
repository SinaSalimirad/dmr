import type { Section } from "@dmr/validations/wellbore";
import {
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { Copy, Plus, Trash2 } from "lucide-react";
import { Reorder } from "motion/react";
import { type RefObject, useState } from "react";
import { Button } from "@/components/ui/button";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { columns } from "../_lib/model";
import { SectionRow } from "./section-row";
import { card, cardFooter, cardHeader, cardTitle, checkbox } from "./styles";

const heading =
  "relative h-12 border-b border-border bg-workspace p-1 text-center text-xs font-semibold text-foreground";
const groupHeading = cn(heading, "h-[34px] border-l");
const shortcut = "rounded border border-border bg-workspace px-1.5 py-0.5";
const definitions = columns.map(({ id }) => ({ id }));
export function Sections({
  rows,
  current,
  add,
  commit,
  errors,
  message,
  activate,
  editing,
  startDrag,
  endDrag,
}: {
  rows: Section[];
  current?: Section;
  add: (source?: Section) => void;
  commit: (next: Section[]) => void;
  errors: Map<string, string>;
  message: (s: string) => void;
  activate: (id: string) => void;
  editing: RefObject<boolean>;
  startDrag: () => void;
  endDrag: () => void;
}) {
  "use no memo";
  const [selection, set] = useState<RowSelectionState>({});
  const table = useReactTable({
    data: rows,
    columns: definitions,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection },
    onRowSelectionChange: set,
  });
  const count = table.getSelectedRowModel().rows.length;
  const model = table.getRowModel();
  return (
    <article
      className={cn(
        card,
        "[&_[data-slot=table-container]]:max-h-[49vh] [&_[data-slot=table-container]]:scroll-pt-[90px]",
      )}
    >
      <header className={cardHeader}>
        <h3 className={cardTitle}>Sections</h3>
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={!current}
            onClick={() => add(current)}
          >
            <Copy />
            Duplicate
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!count}
            onClick={() => {
              commit(rows.filter((r) => !selection[r.id]));
              set({});
            }}
          >
            <Trash2 />
            Delete
          </Button>
        </div>
      </header>
      <Table
        aria-label="Wellbore sections"
        className="min-w-[890px] text-[13px] table-fixed border-separate border-spacing-0"
      >
        <colgroup>
          <col className="w-9" />
          <col className="w-10" />
          <col className="w-44" />
          <col span={9} />
        </colgroup>
        <TableHeader className="sticky top-0 z-3">
          <TableRow>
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
            <TableHead className={heading} rowSpan={2}>
              #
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
          onReorder={(ids) =>
            commit(ids.map((id) => model.rowsById[id].original))
          }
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
              commit={commit}
              errors={errors}
              message={message}
              startDrag={startDrag}
              endDrag={endDrag}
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
        className="flex items-center gap-2 px-5 py-4 font-medium text-primary"
        onClick={() => add()}
      >
        <Plus size={16} />
        Add section
      </button>
      <footer className={cardFooter}>
        <span>
          {rows.length} section{rows.length === 1 ? "" : "s"} · {count} selected
        </span>
        <span>
          <kbd className={shortcut}>Tab</kbd> Next cell　
          <kbd className={shortcut}>Enter</kbd> Next row
        </span>
      </footer>
    </article>
  );
}
