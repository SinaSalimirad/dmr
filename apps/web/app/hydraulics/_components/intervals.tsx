import { Popover } from "@base-ui/react/popover";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { Columns3 } from "lucide-react";
import { useState } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  card,
  cardFooter,
  cardHeader,
  cardTitle,
} from "../../wellbore/_components/styles";
import { fmt, type Interval, md, type Results } from "../_lib/model";

const fields: [string, string, (i: Interval) => string][] = [
  ["MD range", "ft", (i) => i.range],
  ["Element", "", (i) => i.element],
  ["Bore", "in", (i) => fmt(i.boreDiameter, 4, 2)],
  ["OD", "in", (i) => fmt(i.outerDiameter, 4, 2)],
  ["Volume", "bbl", (i) => fmt(i.annularVolumeBbl)],
  ["Velocity", "ft/min", (i) => fmt(i.velocity?.annularVelocityFtPerMin)],
  ["Return", "min", (i) => fmt(i.returnMinutes)],
  ["Top MD", "ft", (i) => md(i.topMD)],
  ["Bottom MD", "ft", (i) => md(i.bottomMD)],
  ["Length", "ft", (i) => md(i.length)],
  ["Area", "in²", (i) => fmt(i.annularAreaSquareInches)],
  ["Capacity", "bbl/ft", (i) => fmt(i.annularCapacityBblPerFt, 5)],
  ["Velocity SI", "m/s", (i) => fmt(i.velocity?.annularVelocityMPerSecond)],
];
const columns = fields.map(([id, unit, accessorFn]) => ({
  id,
  header: unit,
  accessorFn,
}));
export type Selection = {
  rows: Interval[];
  selected?: Interval;
  select: (id: string) => void;
};
export function Intervals({
  rows,
  selected,
  select,
  snapshot,
  report,
}: Selection & Results) {
  const [message, setMessage] = useState("");
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (i) => i.id,
    getCoreRowModel: getCoreRowModel(),
    initialState: {
      columnVisibility: Object.fromEntries(
        columns.slice(7).map((c) => [c.id, false]),
      ),
    },
  });
  const op = snapshot.operating;
  const path =
    op.bit_depth === null || op.bit_depth < op.surface_return_md
      ? null
      : op.bit_depth - op.surface_return_md;
  return (
    <article className={`${card} [&_[data-slot=table-container]]:max-h-96`}>
      <header className={cardHeader}>
        <h2 className={cardTitle}>Annular intervals</h2>
        <div className="flex items-center gap-3 text-xs text-subtle">
          Calculated from actual geometry
          <Popover.Root>
            <Popover.Trigger
              aria-label="Visible columns"
              className="rounded border border-border p-1.5 hover:text-primary print:hidden"
            >
              <Columns3 size={16} />
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner align="end">
                <Popover.Popup className="grid gap-2 rounded-lg border bg-background p-4 text-sm text-foreground shadow">
                  {table
                    .getAllColumns()
                    .slice(7)
                    .map((c) => (
                      <label key={c.id}>
                        <input
                          type="checkbox"
                          checked={c.getIsVisible()}
                          onChange={c.getToggleVisibilityHandler()}
                        />{" "}
                        {c.id}
                      </label>
                    ))}
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </div>
      </header>
      <Table className="text-center text-[13px] [&_td]:h-11 [&_td]:px-3 [&_tr>:nth-child(2)]:text-left">
        <TableHeader className="sticky top-0 z-10 bg-workspace">
          <TableRow>
            {table.getVisibleLeafColumns().map((c) => (
              <TableHead key={c.id} className="h-12 text-center text-xs">
                {c.id}
                <span className="block font-normal text-subtle">
                  {String(c.columnDef.header)}
                </span>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => {
            const active = selected?.id === row.id;
            async function copy() {
              try {
                await navigator.clipboard.writeText(
                  row
                    .getVisibleCells()
                    .filter((c) => c.column.id !== "Element")
                    .map((c) => String(c.getValue()).replaceAll(",", ""))
                    .join("\t"),
                );
                setMessage("Row copied");
              } catch {
                setMessage("Clipboard unavailable. Select text to copy.");
              }
            }
            return (
              <TableRow
                key={row.id}
                id={`interval-${row.id}`}
                className={
                  active
                    ? "cursor-pointer bg-primary/10 hover:bg-primary/15"
                    : "cursor-pointer hover:bg-primary/5"
                }
                onClick={() => {
                  if (!window.getSelection()?.toString()) {
                    select(row.id);
                    document
                      .getElementById(`interval-${row.id}`)
                      ?.querySelector("button")
                      ?.focus({ preventScroll: true });
                  }
                  setMessage("");
                }}
              >
                {row.getVisibleCells().map((c) => (
                  <TableCell key={c.id}>
                    {c.column.id === "MD range" ? (
                      <button
                        type="button"
                        className="cursor-pointer font-medium text-primary"
                        aria-pressed={active}
                        onKeyDown={(e) => {
                          if (
                            (e.ctrlKey || e.metaKey) &&
                            e.key === "c" &&
                            !window.getSelection()?.toString()
                          ) {
                            e.preventDefault();
                            void copy();
                          }
                        }}
                      >
                        {String(c.getValue())}
                      </button>
                    ) : (
                      String(c.getValue())
                    )}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      {!rows.length && (
        <p className="p-5 text-subtle">No resolved annular intervals.</p>
      )}
      <footer className={cardFooter}>
        <span>Total return path · {md(path)} ft</span>
        <output className="print:hidden">
          {message || "Focus MD · Ctrl+C to copy row"}
        </output>
        <strong className="text-foreground">
          {fmt(report.totalAnnularVolumeBbl)} bbl /{" "}
          {fmt(report.bottomsUp?.minutes)} min
        </strong>
      </footer>
    </article>
  );
}
export function IntervalDetails({ row: i }: { row: Interval }) {
  return (
    <section className={`${card} p-4`}>
      <h3 className="font-semibold">
        {i.element} · {i.range} ft MD
      </h3>
      <dl className="mt-2 grid grid-cols-2 gap-2 text-xs">
        {fields.slice(2).map(([name, unit, value]) => (
          <div key={name}>
            <dt className="text-subtle">{name}</dt>
            <dd>
              {value(i)} {unit}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
