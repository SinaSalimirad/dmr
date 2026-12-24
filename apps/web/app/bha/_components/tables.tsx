import { Tooltip } from "@base-ui/react/tooltip";
import { getCoreRowModel, useReactTable } from "@tanstack/react-table";
import { ChevronRight, Trash2 } from "lucide-react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import { label } from "@/components/common/data-grid/grid";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt, md } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Editor } from "../_hooks/use-bha-editor";
import { common, detailed, pasteTools, toolColumns } from "../_lib/assembly";
import { Components } from "./components-table";
import { order } from "./order";
import { ToolPicker } from "./tool-picker";

const headings = [
  ...toolColumns,
  { id: "volume", label: "Internal vol.", unit: "bbl" },
  { id: "order", label: "Order", unit: "" },
  { id: "actions", label: "Actions", unit: "" },
];
export function Tables({ e }: { e: Editor }) {
  "use no memo";
  const { rows, result, commit } = e;
  const table = useReactTable({
    data: rows,
    columns: headings,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (r) => r.id,
  });
  const selected = table.getSelectedRowModel().rows;
  const actions = order(rows, commit, "tool", (id) => e.activate(id));
  return (
    <Tooltip.Provider>
      <article
        className={`${card} **:data-[slot=table-container]:max-h-[48vh]`}
      >
        <header className={header}>
          <h2 className={title}>Assembly tools</h2>
          {!!selected.length && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                commit(rows.filter((r) => !table.getRow(r.id).getIsSelected()));
                table.resetRowSelection();
              }}
            >
              <Trash2 />
              Remove selected ({selected.length})
            </Button>
          )}
          {rows.length > 0 && result.assembly?.top != null && (
            <span className="text-xs text-subtle">
              Top MD{" "}
              <b className="text-foreground">{md(result.assembly.top)} ft</b> ·
              Bottom MD{" "}
              <b className="text-foreground">{md(result.assembly.bottom)} ft</b>
            </span>
          )}
        </header>
        <Table
          aria-label="Assembly tools"
          className="min-w-[775px] table-fixed text-[13px]"
        >
          <colgroup>
            <col span={3} className="w-8" />
            <col />
            <col className="w-[110px]" />
            <col span={3} className="w-[76px]" />
            <col className="w-[92px]" />
            <col span={2} className="w-14" />
          </colgroup>
          <TableHeader className="sticky top-0 z-10 bg-workspace">
            <TableRow className="border-border [&>th]:h-12 [&>th]:px-1 [&>th]:text-center [&>th]:text-xs [&>th]:font-semibold">
              <TableHead>
                <input
                  type="checkbox"
                  className="size-[15px] align-middle accent-primary"
                  aria-label="Select all tools"
                  disabled={!rows.length}
                  ref={(node) => {
                    if (node)
                      node.indeterminate = table.getIsSomeRowsSelected();
                  }}
                  checked={table.getIsAllRowsSelected()}
                  onChange={table.getToggleAllRowsSelectedHandler()}
                />
              </TableHead>
              <TableHead />
              <TableHead>#</TableHead>
              {headings.map((h) => (
                <TableHead key={h.id}>
                  {h.label}
                  {h.unit && (
                    <div className="font-normal text-subtle">({h.unit})</div>
                  )}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.map((r) => {
              const row = r.original,
                i = r.index;
              const current = e.tool.id === row.id;
              const { geometry, errors, value } = result.tools[i];
              const parts = value?.components;
              const derived = {
                length: geometry?.length,
                outer_diameter: parts && common(parts, "outer_diameter"),
                inner_diameter: parts && common(parts, "inner_diameter"),
              };
              const activate = () => e.activate(row.id);
              return (
                <TableRow
                  key={row.id}
                  {...actions.drop(i)}
                  className={`h-12 text-center ${current || r.getIsSelected() ? "bg-actual-surface" : ""}`}
                  onClick={(event) => {
                    if (
                      !(event.target as Element).closest(
                        "button,input,[role=menuitem]",
                      )
                    )
                      activate();
                  }}
                >
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Select tool ${i + 1}`}
                      className="size-[15px] align-middle accent-primary"
                      checked={r.getIsSelected()}
                      onChange={(event) => {
                        r.getToggleSelectedHandler()(event);
                        activate();
                      }}
                    />
                  </td>
                  <td>
                    {row.geometry_mode === "detailed" && (
                      <button
                        type="button"
                        className="align-middle text-primary"
                        aria-label="Toggle components"
                        aria-expanded={current && e.expanded}
                        onClick={() =>
                          current && e.expanded
                            ? e.setCollapsed(row.id)
                            : activate()
                        }
                      >
                        <ChevronRight
                          size={16}
                          className={current && e.expanded ? "rotate-90" : ""}
                        />
                      </button>
                    )}
                  </td>
                  <td className="text-subtle">{i + 1}</td>
                  {toolColumns.map((column, col) => {
                    const id = column.id,
                      locked = column.disabled?.(row);
                    const computed = derived[id as keyof typeof derived];
                    const display = locked
                      ? typeof computed === "string"
                        ? computed
                        : fmt(computed, 4, 0)
                      : id === "geometry_mode"
                        ? label(row.geometry_mode)
                        : String(row[id] ?? "—");
                    return (
                      <EditableCell
                        key={id}
                        row={row}
                        column={column}
                        col={col}
                        index={i}
                        width={toolColumns.length}
                        display={display}
                        copyValue={locked ? display : undefined}
                        className={locked ? "text-primary" : ""}
                        editing={e.editing}
                        activate={activate}
                        error={errors[id]}
                        control={
                          id === "tool_type"
                            ? (open, setOpen, search) => (
                                <ToolPicker
                                  {...{ open, setOpen, search }}
                                  value={row.tool_type}
                                  change={(tool_type) =>
                                    commit(e.replace({ ...row, tool_type }))
                                  }
                                />
                              )
                            : undefined
                        }
                        preview={(v) =>
                          e.setLive(
                            v === undefined
                              ? undefined
                              : e.replace({ ...row, [id]: v }),
                          )
                        }
                        change={(v) => {
                          if (id === "geometry_mode") {
                            if (v === "simple") e.setConversion(row);
                            else {
                              commit(e.replace(detailed(row)));
                              activate();
                            }
                          } else commit(e.replace({ ...row, [id]: v }));
                        }}
                        paste={(text) => {
                          try {
                            commit(pasteTools(rows, i, col, text));
                            return true;
                          } catch (err) {
                            e.message(String(err));
                            return false;
                          }
                        }}
                      />
                    );
                  })}
                  <td className="text-primary">
                    {fmt(geometry?.internalVolumeBbl)}
                  </td>
                  <td>{actions.grip(i)}</td>
                  <td>{actions.menu(i)}</td>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
        {!rows.length && (
          <p className="p-5">Add a tool to start the assembly.</p>
        )}
        <footer className="flex flex-wrap justify-between gap-2 border-t border-border px-5 py-3 text-xs text-subtle">
          <span>Surface → Bit · Drag to reorder</span>
          <span>Double-click to edit · Tab to move · Ctrl + V to paste</span>
        </footer>
      </article>
      {e.expanded && <Components e={e} />}
    </Tooltip.Provider>
  );
}
