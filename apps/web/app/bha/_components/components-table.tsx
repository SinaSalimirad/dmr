import type { ComponentDraft } from "@dmr/calculations";
import { Plus } from "lucide-react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Editor } from "../_hooks/use-bha-editor";
import { componentColumns, pasteComponents, toolName } from "../_lib/assembly";
import { order } from "./order";

const outputs = [
  ["steelDisplacementBbl", "Steel disp."],
  ["internalVolumeBbl", "Internal vol."],
  ["closedDisplacementBbl", "Closed disp."],
] as const;
export function Components({ e }: { e: Editor }) {
  const { tool } = e;
  const { parts, geometry, errors } = e.result.tools[e.index];
  const rows = tool.components;
  const update = (components: ComponentDraft[]) =>
    e.replace({ ...tool, components });
  const actions = order(
    rows,
    (next) => e.commit(update(next)),
    "component",
    (id) => e.activate(tool.id, id),
  );
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>{toolName(tool.tool_type)} components</h2>
        <Button size="sm" variant="outline" onClick={e.addComponent}>
          <Plus />
          Add component
        </Button>
      </header>
      <Table
        aria-label="Tool components"
        className="min-w-[775px] table-fixed text-center text-[13px]"
      >
        <colgroup>
          <col className="w-9" />
          <col />
          <col span={3} className="w-[76px]" />
          <col span={3} className="w-[94px]" />
          <col className="w-16" />
        </colgroup>
        <TableHeader className="bg-workspace">
          <TableRow className="border-border [&>th]:h-12 [&>th]:px-1 [&>th]:text-center [&>th]:text-xs [&>th]:font-semibold">
            <TableHead>#</TableHead>
            {componentColumns.map((c) => (
              <TableHead key={c.id}>
                {c.label}
                {c.unit && (
                  <div className="font-normal text-subtle">({c.unit})</div>
                )}
              </TableHead>
            ))}
            {outputs.map(([id, text]) => (
              <TableHead key={id}>
                {text}
                <div className="font-normal text-subtle">(bbl)</div>
              </TableHead>
            ))}
            <TableHead>Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, i) => {
            const activate = () => e.activate(tool.id, row.id);
            return (
              <TableRow
                key={row.id}
                {...actions.drop(i)}
                className={`h-12 ${e.part?.id === row.id ? "bg-success/10" : ""}`}
                onClick={(event) => {
                  if (
                    !(event.target as Element).closest("button,[role=menuitem]")
                  )
                    activate();
                }}
              >
                <td className="text-subtle">{i + 1}</td>
                {componentColumns.map((column, col) => {
                  const edit = (value: string | null) =>
                    update(
                      rows.map((c) =>
                        c === row
                          ? {
                              ...row,
                              [column.id]:
                                column.id === "name" ? (value ?? "") : value,
                            }
                          : c,
                      ),
                    );
                  return (
                    <EditableCell
                      key={column.id}
                      row={row}
                      column={column}
                      col={col}
                      index={i}
                      width={componentColumns.length}
                      display={row[column.id] ?? "—"}
                      editing={e.editing}
                      activate={activate}
                      error={errors[`components.${row.id}.${column.id}`]}
                      preview={(v) =>
                        e.setLive(v === undefined ? undefined : edit(v))
                      }
                      change={(v) => e.commit(edit(v))}
                      paste={(text) => {
                        try {
                          e.commit(update(pasteComponents(tool, i, col, text)));
                          return true;
                        } catch (err) {
                          e.message(String(err));
                          return false;
                        }
                      }}
                    />
                  );
                })}
                {outputs.map(([id]) => (
                  <td key={id} className="text-primary">
                    {fmt(parts[i]?.[id])}
                  </td>
                ))}
                <td>
                  {actions.grip(i)}
                  {actions.menu(i)}
                </td>
              </TableRow>
            );
          })}
        </TableBody>
        <tfoot className="border-t border-border bg-primary/5 font-semibold text-primary">
          <tr className="h-11">
            <td colSpan={2} className="pl-5 text-left text-foreground">
              Total
            </td>
            <td>{fmt(geometry?.length, 4, 0)}</td>
            <td colSpan={2} />
            {outputs.map(([id]) => (
              <td key={id}>{fmt(geometry?.[id])}</td>
            ))}
            <td />
          </tr>
        </tfoot>
      </Table>
      <footer className="flex flex-wrap justify-between gap-2 px-5 py-3 text-xs text-subtle">
        <span>Length is summed from components.</span>
        <span>Enter ↓ · Shift + Enter ↑ · Ctrl + Z undo</span>
      </footer>
    </article>
  );
}
