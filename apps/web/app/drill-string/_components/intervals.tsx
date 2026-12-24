import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import type { KeyboardEvent } from "react";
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
import { display, type IntervalRow, measures } from "../_lib/intervals";
import type { Preview } from "../_lib/operating";

const columns = [
  { id: "name", label: "Element", unit: "" },
  ...measures.map(([id, label, unit]) => ({
    id,
    label: label.replace("displacement", "disp.").replace("volume", "vol."),
    unit,
  })),
];
const definitions = columns.map((c) => ({ id: c.id }));
export function Intervals({
  data,
  rows,
  expanded,
  toggle,
  active,
  select,
}: {
  data: Preview;
  rows: IntervalRow[];
  expanded: Set<string>;
  toggle: (id: string) => void;
  active?: string;
  select: (id: string) => void;
}) {
  "use no memo";
  const table = useReactTable({
    data: rows,
    autoResetPageIndex: false,
    columns: definitions,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
  });
  const ds = data.string;

  function navigate(
    event: KeyboardEvent<HTMLButtonElement>,
    r: IntervalRow,
    index: number,
  ) {
    let target: string | undefined;
    switch (event.key) {
      case "ArrowUp":
        target = rows[index - 1]?.id;
        break;
      case "ArrowDown":
        target = rows[index + 1]?.id;
        break;
      case "Home":
        target = rows[0]?.id;
        break;
      case "End":
        target = rows.at(-1)?.id;
        break;
      case "ArrowRight":
        if (!r.children) return;
        if (!expanded.has(r.id)) toggle(r.id);
        else target = r.children[0].id;
        break;
      case "ArrowLeft":
        if (r.children && expanded.has(r.id)) toggle(r.id);
        else target = r.parentId;
        break;
      default:
        return;
    }
    event.preventDefault();
    if (target) {
      select(target);
      document.getElementById(`interval-${target}`)?.focus();
    }
  }

  return (
    <article
      className={`${card} **:data-[slot=table-container]:max-h-[42vh] **:data-[slot=table-container]:scroll-pt-14`}
    >
      <header className={header}>
        <h2 className={title}>String intervals</h2>
        <span className="text-xs text-subtle">Return MD to bit</span>
      </header>
      <Table
        aria-label="String intervals"
        className="min-w-[810px] text-center text-[13px]"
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
              className={cn(
                "cursor-pointer border-border data-[state=selected]:bg-primary/10",
                r.parentId ? "h-10 bg-workspace/70" : "h-12",
              )}
              data-state={active === r.id ? "selected" : undefined}
              onClick={() => {
                select(r.id);
                document
                  .getElementById(`interval-${r.id}`)
                  ?.focus({ preventScroll: true });
              }}
            >
              <td className="min-w-40 max-w-56 pr-2 text-left whitespace-normal">
                <div
                  className={cn(
                    "flex items-center gap-1",
                    r.parentId ? "pl-12" : "pl-2",
                  )}
                >
                  {r.children ? (
                    <button
                      type="button"
                      className="grid size-7 shrink-0 place-items-center rounded hover:bg-primary/10"
                      aria-label={`${expanded.has(r.id) ? "Collapse" : "Expand"} ${r.name}`}
                      aria-expanded={expanded.has(r.id)}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggle(r.id);
                      }}
                    >
                      <ChevronRight
                        className={cn(
                          "size-4 transition-transform",
                          expanded.has(r.id) && "rotate-90",
                        )}
                      />
                    </button>
                  ) : (
                    !r.parentId && <span className="w-7 shrink-0" />
                  )}
                  <button
                    type="button"
                    className={cn(
                      "flex items-center gap-2 text-left wrap-anywhere",
                      !r.parentId && "font-medium",
                    )}
                    id={`interval-${r.id}`}
                    aria-pressed={active === r.id}
                    onKeyDown={(event) => navigate(event, r, index)}
                  >
                    {!r.parentId && (
                      <span
                        className={cn(
                          "size-2 shrink-0 rounded-full",
                          r.kind === "bha" ? "bg-success" : "bg-primary",
                        )}
                      />
                    )}
                    {r.componentName ?? r.name}
                  </button>
                </div>
              </td>
              {measures.map(([id, , unit]) => (
                <td
                  key={id}
                  title={String(r[id] ?? "—")}
                  className={unit === "bbl" ? "px-2 text-primary" : "px-2"}
                >
                  {display(r[id], unit)}
                </td>
              ))}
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
