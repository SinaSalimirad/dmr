import {
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { CalendarDays } from "lucide-react";
import { type RefObject, useState } from "react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  columns,
  effectiveSystem,
  fmt,
  type inspect,
  type Pit,
  pasteReadings,
  type Reading,
  reading,
  type System,
  update,
} from "../_lib/readings";
import { Fill, Routing, Status, SystemPicker } from "./cells";
import { Actions, type Panel } from "./management";
import { card, header, title } from "./styles";

const headings = [
  { id: "name", label: "Pit name", unit: "" },
  ...columns,
  { id: "fill", label: "Fill level", unit: "%" },
  { id: "mass", label: "Mass", unit: "t" },
  { id: "actions", label: "Actions", unit: "" },
];
const check = "size-[15px] align-middle accent-primary";
const badge = "rounded border border-border bg-background px-1.5 py-0.5";
export function ReadingsTable({
  date,
  select,
  rows,
  systems,
  details,
  commit,
  editing,
  manage,
  dirty,
  message,
  missing,
}: {
  date: string;
  select: (d: string) => void;
  rows: Reading[];
  systems: System[];
  details: ReturnType<typeof inspect>[];
  commit: (rows: Reading[]) => void;
  editing: RefObject<boolean>;
  manage: (p: Panel) => void;
  dirty: boolean;
  message: (s: string) => void;
  missing: Pit[];
}) {
  "use no memo";
  const [selection, set] = useState<RowSelectionState>({});
  const table = useReactTable({
    data: rows,
    columns: headings,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection },
    onRowSelectionChange: set,
  });
  const count = rows.filter((r) => r.status === "active" && r.in_loop).length;
  const formatted = new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  return (
    <article
      className={cn(
        card,
        "**:data-[slot=table-container]:max-h-[50vh] **:data-[slot=table-container]:scroll-pt-14",
      )}
    >
      <header className={header}>
        <h3 className={title}>Daily readings</h3>
        <label className="relative flex items-center gap-2 rounded-md border border-border px-3 py-2 font-medium focus-within:ring-2 focus-within:ring-primary">
          <CalendarDays size={15} className="text-subtle" />
          {formatted}
          <input
            aria-label="Report date"
            type="date"
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            value={date}
            onClick={(e) => e.currentTarget.showPicker?.()}
            onChange={(e) => {
              if (e.target.value) select(e.target.value);
            }}
          />
        </label>
      </header>
      <Table
        aria-label="Daily readings"
        className="min-w-292.5 table-fixed border-separate border-spacing-0 text-[13px]"
      >
        <colgroup>
          <col className="w-10" />
          <col className="w-9" />
          <col />
          <col className="w-32" />
          <col />
          <col span={3} className="w-26" />
          <col className="w-32" />
          <col className="w-46" />
          <col className="w-24" />
          <col className="w-18" />
        </colgroup>
        <TableHeader className="sticky top-0 z-10 bg-workspace">
          <TableRow className="[&>th]:h-12 [&>th]:border-y [&>th]:border-border [&>th]:text-center [&>th]:text-xs [&>th]:font-semibold">
            <TableHead>
              <input
                type="checkbox"
                className={check}
                aria-label="Select all pits"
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
                  (h.id === "name" || h.id === "system") && "text-left! pl-3",
                  h.id === "fill" && "border-l",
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
            const { errors, level } = details[r.index];
            const options = systems.map((s) => effectiveSystem(row, s));
            const systemName = options.find((s) => s.id === row.system)?.name;
            return (
              <TableRow
                key={r.id}
                className={cn(
                  "text-center [&>td]:h-12 [&>td]:border-b [&>td]:border-border",
                  r.getIsSelected()
                    ? "bg-actual-surface hover:bg-actual-surface"
                    : "hover:bg-workspace",
                )}
              >
                <td>
                  <input
                    type="checkbox"
                    className={check}
                    aria-label={`Select ${row.name}`}
                    checked={r.getIsSelected()}
                    onChange={r.getToggleSelectedHandler()}
                  />
                </td>
                <td
                  className={r.getIsSelected() ? "text-primary" : "text-subtle"}
                >
                  {r.index + 1}
                </td>
                <td
                  title={row.name}
                  className="truncate px-3 text-left font-medium"
                >
                  {row.name}
                </td>
                {columns.map((column, col) => {
                  const key = column.id;
                  const change = (value: string | null) => {
                    const next = { ...row };
                    update(next, key, value);
                    commit(rows.map((p) => (p.id === row.id ? next : p)));
                  };
                  return (
                    <EditableCell
                      key={key}
                      row={row}
                      column={column}
                      index={r.index}
                      col={col}
                      width={columns.length}
                      editing={editing}
                      change={change}
                      display={
                        key === "status" ? (
                          <Status status={row.status} />
                        ) : key === "capacity" ? (
                          fmt(row.capacity, 4)
                        ) : key === "in_loop" ? (
                          "Off"
                        ) : (
                          String(row[key] ?? "—")
                        )
                      }
                      copyValue={
                        key === "system"
                          ? (systemName ?? "")
                          : key === "capacity"
                            ? String(row.capacity)
                            : key === "in_loop" && row.status !== "active"
                              ? ""
                              : undefined
                      }
                      className={cn(
                        "px-1",
                        key === "system" && "text-left",
                        key === "capacity" && "text-subtle",
                        key === "in_loop" &&
                          row.status !== "active" &&
                          "text-subtle",
                      )}
                      control={
                        key === "system"
                          ? (open, setOpen, search) => (
                              <SystemPicker
                                {...{
                                  row,
                                  options,
                                  open,
                                  setOpen,
                                  search,
                                  change,
                                }}
                                create={
                                  dirty
                                    ? undefined
                                    : () => manage({ kind: "system" })
                                }
                              />
                            )
                          : key === "in_loop"
                            ? (open, setOpen) => (
                                <Routing {...{ row, open, setOpen, change }} />
                              )
                            : undefined
                      }
                      error={dirty || row.old ? errors[key] : undefined}
                      paste={(text) => {
                        try {
                          commit(
                            pasteReadings(rows, systems, r.index, col, text),
                          );
                        } catch (e) {
                          message(
                            e instanceof Error ? e.message : "Paste failed.",
                          );
                        }
                      }}
                    />
                  );
                })}
                <td className="border-l">
                  <Fill row={row} level={level} />
                </td>
                <td className="text-primary">{fmt(level?.tonnes)}</td>
                <td>
                  <Actions
                    kind="pit"
                    name={row.name}
                    id={row.id}
                    show={manage}
                    disabled={dirty}
                  />
                </td>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {!rows.length && (
        <p className="p-8 text-center text-subtle">
          No pits yet. Add a physical pit to start daily readings.
        </p>
      )}
      {missing.length > 0 && (
        <div className="flex flex-wrap gap-3 p-3 text-xs">
          Not in this report:{" "}
          {missing.map((p) => (
            <span key={p.id}>
              <button
                type="button"
                className="text-primary"
                onClick={() => commit([...rows, reading(p)])}
              >
                + Include {p.name}
              </button>{" "}
              <Actions
                kind="pit"
                name={p.name}
                id={p.id}
                show={manage}
                disabled={dirty}
              />
            </span>
          ))}
        </div>
      )}
      <footer className="flex flex-wrap justify-between gap-2 px-5 py-3.5 text-xs text-subtle">
        <span>
          {rows.length} pit{rows.length === 1 ? "" : "s"} · {count} on loop
        </span>
        <span>
          <kbd className={badge}>Tab</kbd> Next cell　
          <kbd className={badge}>Enter</kbd> Next row
        </span>
      </footer>
    </article>
  );
}
