import { Tooltip } from "@base-ui/react/tooltip";
import {
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Copy, Ellipsis, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  EditableCell,
  focusCell,
} from "@/components/common/data-grid/editable-cell";
import { destination } from "@/components/common/data-grid/grid";
import { StatusBadge } from "@/components/common/engineering";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { fmt } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Editor } from "../_hooks/use-pump-editor";
import { columns, edit, move, type Pump, paste, remove } from "../_lib/pumps";

const headings = [
  ...columns,
  { id: "output", label: "Actual output", unit: "gal/stk" },
  { id: "flow", label: "Flow", unit: "gpm" },
  { id: "status", label: "Status", unit: "" },
  { id: "actions", label: "Actions", unit: "" },
];
const check = "size-[15px] align-middle accent-primary";
export function Badge({ status }: { status: Pump["status"] }) {
  const color =
    status === "Running"
      ? "bg-success/10 text-success"
      : status === "Invalid"
        ? "bg-destructive/10 text-destructive"
        : status === "Missing SPM"
          ? "bg-amber-500/10 text-amber-700 dark:text-amber-300"
          : "bg-slate-400/10 text-subtle";
  return <StatusBadge className={color}>{status}</StatusBadge>;
}
function Actions({ editor: e, pump: p }: { editor: Editor; pump: Pump }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Actions for ${p.name}`}
        className="inline-grid size-8 place-items-center rounded hover:bg-workspace"
      >
        <Ellipsis size={17} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => e.add(p.index)}>
          <Copy />
          Duplicate pump
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={p.index === 0}
          onClick={() => e.commit(move(e.rows, p.index, -1))}
        >
          <ArrowUp />
          Move up
        </DropdownMenuItem>
        <DropdownMenuItem
          disabled={p.index === e.rows.length - 1}
          onClick={() => e.commit(move(e.rows, p.index, 1))}
        >
          <ArrowDown />
          Move down
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => e.commit(remove(e.rows, [p.row.id]))}
        >
          <Trash2 />
          Remove pump
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
export function PumpTable({ editor: e }: { editor: Editor }) {
  "use no memo";
  const [selection, set] = useState<RowSelectionState>({});
  const { rows, commit, result } = e;
  const table = useReactTable({
    data: rows,
    columns: headings,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.id,
    state: { rowSelection: selection },
    onRowSelectionChange: set,
  });
  const ids = table.getSelectedRowModel().rows.map((r) => r.id);
  return (
    <article
      className={cn(
        card,
        "**:data-[slot=table-container]:max-h-[50vh] **:data-[slot=table-container]:scroll-pt-14",
      )}
    >
      <header className={header}>
        <h2 className={title}>Pump configuration</h2>
        <div className="flex flex-wrap items-center gap-3 text-xs text-subtle">
          {e.dirty && (
            <span className="rounded-full bg-primary/10 px-3 py-1 font-medium text-primary">
              Unsaved preview
            </span>
          )}
          {!!ids.length && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                commit(remove(rows, ids));
                set({});
              }}
            >
              <Trash2 />
              Remove selected ({ids.length})
            </Button>
          )}
          <Button onClick={() => e.add()} disabled={e.busy}>
            <Plus /> Add pump
          </Button>
        </div>
      </header>
      <Tooltip.Provider>
        <Table
          aria-label="Pump configuration"
          className="min-w-[1100px] table-fixed border-separate border-spacing-0 text-[13px]"
        >
          <colgroup>
            <col className="w-10" />
            <col className="w-9" />
            <col />
            <col span={2} className="w-24" />
            <col className="w-28" />
            <col span={2} className="w-24" />
            <col span={2} className="w-28" />
            <col className="w-32" />
            <col className="w-18" />
          </colgroup>
          <TableHeader className="sticky top-0 z-10 bg-workspace">
            <TableRow className="[&>th]:h-12 [&>th]:border-y [&>th]:border-border [&>th]:text-center [&>th]:text-xs [&>th]:font-semibold">
              <TableHead>
                <input
                  type="checkbox"
                  className={check}
                  aria-label="Select all pumps"
                  disabled={!rows.length}
                  checked={table.getIsAllRowsSelected()}
                  onChange={table.getToggleAllRowsSelectedHandler()}
                  ref={(n) => {
                    if (n) n.indeterminate = table.getIsSomeRowsSelected();
                  }}
                />
              </TableHead>
              <TableHead>#</TableHead>
              {headings.map((h) => (
                <TableHead
                  key={h.id}
                  className={cn(
                    h.id === "model" && "pl-3 text-left!",
                    h.id === "output" && "border-l",
                    (h.id === "output" || h.id === "flow") &&
                      "bg-planned-surface text-planned",
                  )}
                >
                  {h.label}
                  <span className="block text-[11px] font-normal text-subtle">
                    {h.unit}
                  </span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((r) => {
              const row = r.original;
              const p = result.details[r.index];
              const active = e.selected?.row.id === row.id;
              function apply(col: number, text: string) {
                try {
                  commit(paste(rows, r.index, col, text));
                  return true;
                } catch (err) {
                  e.message(
                    err instanceof Error ? err.message : "Paste failed.",
                  );
                  return false;
                }
              }
              return (
                <TableRow
                  key={row.id}
                  onClick={() => e.select(row.id)}
                  className={cn(
                    "text-center [&>td]:h-12 [&>td]:border-b [&>td]:border-border",
                    active || r.getIsSelected()
                      ? "bg-actual-surface hover:bg-actual-surface"
                      : "hover:bg-workspace",
                    active && "shadow-[inset_3px_0_var(--primary)]",
                  )}
                >
                  <td>
                    <input
                      aria-label={`Select ${p.name}`}
                      type="checkbox"
                      className={check}
                      checked={r.getIsSelected()}
                      onClick={(event) => event.stopPropagation()}
                      onChange={r.getToggleSelectedHandler()}
                    />
                  </td>
                  <td className="text-subtle">{r.index + 1}</td>
                  {columns.map((column, col) => {
                    const key = column.id;
                    if (key === "routed")
                      return (
                        <td key={key}>
                          <Switch
                            data-col={col}
                            id={`cell-${row.id}-${col}`}
                            aria-label={`On loop, row ${r.index + 1}`}
                            checked={row.routed}
                            onFocus={() => e.select(row.id)}
                            onCheckedChange={(v) =>
                              commit(edit(rows, r.index, key, String(v)))
                            }
                            onCopy={(event) => {
                              event.preventDefault();
                              event.clipboardData.setData(
                                "text/plain",
                                String(row.routed),
                              );
                            }}
                            onPaste={(event) => {
                              event.preventDefault();
                              apply(
                                col,
                                event.clipboardData.getData("text/plain"),
                              );
                            }}
                            onKeyDown={(event) => {
                              const next = destination(
                                event.key,
                                event.shiftKey,
                                r.index,
                                col,
                                columns.length,
                              );
                              if (next && rows[next[0]] && columns[next[1]]) {
                                event.preventDefault();
                                focusCell(rows[next[0]].id, next[1]);
                              }
                            }}
                          />
                        </td>
                      );
                    return (
                      <EditableCell
                        key={key}
                        row={row}
                        column={column}
                        index={r.index}
                        col={col}
                        width={columns.length}
                        editing={e.editing}
                        activate={() => e.select(row.id)}
                        className={
                          key === "model"
                            ? "px-3 text-left font-medium"
                            : "px-1"
                        }
                        display={
                          key === "model" ? p.name : String(row[key] ?? "—")
                        }
                        error={p.errors[key]}
                        preview={(v) => e.previewCell(r.index, key, v)}
                        change={(v) => commit(edit(rows, r.index, key, v))}
                        paste={(text) => apply(col, text)}
                      />
                    );
                  })}
                  <td className="border-l bg-planned-surface/50 text-primary">
                    {fmt(p.output?.actualGallonsPerStroke, 4)}
                  </td>
                  <td className="bg-planned-surface/50 text-primary">
                    {fmt(p.output?.flowRateGpm)}
                    {!row.routed && !!p.output?.flowRateGpm && (
                      <small className="block text-subtle">Excluded</small>
                    )}
                  </td>
                  <td>
                    <Badge status={p.status} />
                  </td>
                  <td>
                    <Actions editor={e} pump={p} />
                  </td>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Tooltip.Provider>
      {!rows.length && (
        <p className="border-b p-8 text-center text-subtle">
          No mud pumps configured for this date.
        </p>
      )}
      <footer className="flex flex-wrap justify-between gap-2 px-5 py-3.5 text-xs text-subtle">
        <span>
          {rows.length} pump{rows.length === 1 ? "" : "s"} ·{" "}
          {result.routed.length} on loop
        </span>
        <span className="[&_kbd]:rounded [&_kbd]:border [&_kbd]:px-1.5 [&_kbd]:py-0.5">
          <kbd>Tab</kbd> Next cell　<kbd>Enter</kbd> Next row
        </span>
      </footer>
    </article>
  );
}
