import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Preview } from "../_lib/operating";

const columns = [
  { id: "name", label: "Element", unit: "" },
  { id: "topMD", label: "Top MD", unit: "ft" },
  { id: "bottomMD", label: "Bottom MD", unit: "ft" },
  { id: "length", label: "Length", unit: "ft" },
  { id: "outerDiameter", label: "OD", unit: "in" },
  { id: "innerDiameter", label: "ID", unit: "in" },
  { id: "internalVolumeBbl", label: "Internal vol.", unit: "bbl" },
  { id: "steelDisplacementBbl", label: "Steel disp.", unit: "bbl" },
  { id: "closedDisplacementBbl", label: "Closed disp.", unit: "bbl" },
] as const;
const definitions = columns.map((c) => ({ id: c.id }));
export function Intervals({
  data,
  active,
  select,
}: {
  data: Preview;
  active?: string;
  select: (id: string) => void;
}) {
  "use no memo";
  const table = useReactTable({
    data: data.rows,
    columns: definitions,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
  });
  const ds = data.string;
  return (
    <article
      className={`${card} **:data-[slot=table-container]:max-h-[42vh] **:data-[slot=table-container]:scroll-pt-14`}
    >
      <header className={header}>
        <h2 className={title}>String intervals</h2>
        <span className="text-xs text-subtle">Surface to bit</span>
      </header>
      <Table
        aria-label="String intervals"
        className="min-w-[795px] text-center text-[13px]"
      >
        <TableHeader className="sticky top-0 z-10 bg-workspace">
          <TableRow className="border-border">
            {columns.map((c) => (
              <TableHead
                key={c.id}
                className="h-12 text-center text-xs font-semibold first:pl-5 first:text-left"
              >
                {c.label}
                {c.unit && (
                  <div className="font-normal text-subtle">({c.unit})</div>
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map(({ original: r, index }) => (
            <TableRow
              key={r.id}
              className="h-12 cursor-pointer border-border data-[state=selected]:bg-primary/5"
              data-state={active === r.id ? "selected" : undefined}
              onClick={() => select(r.id)}
            >
              <td className="max-w-56 px-5 text-left whitespace-normal">
                <button
                  type="button"
                  className="flex items-center gap-2 text-left font-medium wrap-anywhere"
                  id={`interval-${r.id}`}
                  aria-pressed={active === r.id}
                  onKeyDown={(event) => {
                    if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
                      return;
                    event.preventDefault();
                    const next =
                      data.rows[index + (event.key === "ArrowUp" ? -1 : 1)];
                    if (next) {
                      select(next.id);
                      document.getElementById(`interval-${next.id}`)?.focus();
                    }
                  }}
                >
                  <span
                    className={`size-2 shrink-0 rounded-full ${r.kind === "bha" ? "bg-success" : "bg-primary"}`}
                  />
                  {r.name}
                </button>
              </td>
              {columns.map(
                ({ id, unit }) =>
                  id !== "name" && (
                    <td
                      key={id}
                      title={String(r[id] ?? "—")}
                      className={unit === "bbl" ? "px-2 text-primary" : "px-2"}
                    >
                      {unit === "bbl" ? fmt(r[id], 4) : fmt(r[id], 4, 0)}
                    </td>
                  ),
              )}
            </TableRow>
          ))}
        </TableBody>
        {ds && (
          <tfoot className="border-t border-border bg-workspace font-semibold">
            <tr className="h-11">
              <td colSpan={3} className="pl-5 text-left">
                Submerged total
              </td>
              <td>{fmt(data.length, 4, 0)}</td>
              <td colSpan={2} />
              <td>{fmt(ds.totalInternalVolumeBbl, 4)}</td>
              <td>{fmt(ds.totalSteelDisplacementBbl, 4)}</td>
              <td>{fmt(ds.totalClosedDisplacementBbl, 4)}</td>
            </tr>
          </tfoot>
        )}
      </Table>
      {!data.rows.length && (
        <p className="p-5 text-subtle">
          {ds
            ? "No string between return and bit."
            : "Check the operating inputs and diagnostics to resolve the string."}
        </p>
      )}
    </article>
  );
}
