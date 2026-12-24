import type { ComponentDraft } from "@dmr/calculations";
import { GripVertical, Plus } from "lucide-react";
import {
  motion,
  Reorder,
  useDragControls,
  useIsPresent,
  useReducedMotion,
} from "motion/react";
import { Fragment, useRef } from "react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import { checkbox } from "@/components/common/engineering-styles";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmt } from "../../hydraulics/_lib/model";

import type { Editor } from "../_hooks/use-bha-editor";
import {
  componentColumns,
  type Preview,
  pasteComponents,
  reorder,
} from "../_lib/assembly";

export const outputs = [
  { id: "steelDisplacementBbl", label: "Steel disp.", unit: "bbl" },
  { id: "internalVolumeBbl", label: "Internal vol.", unit: "bbl" },
  { id: "closedDisplacementBbl", label: "Closed disp.", unit: "bbl" },
] as const;

export function VolumeCells({
  value,
}: {
  value:
    | Preview["tools"][number]["geometry"]
    | Preview["tools"][number]["parts"][number];
}) {
  return (
    <>
      {outputs.map(({ id }, index) => (
        <td
          key={id}
          className={cn(
            "bg-planned/4 text-center text-primary",
            index === 0 && "border-l",
          )}
        >
          {fmt(value?.[id])}
        </td>
      ))}
    </>
  );
}

export function AssemblyColumns() {
  return (
    <>
      <col className="w-10" />
      <col className="w-52" />
      <col className="w-28" />
      <col span={3} />
      <col span={3} className="w-24" />
    </>
  );
}

type ComponentProps = {
  e: Editor;
  parentIndex: number;
  checked: ReadonlySet<string>;
  toggle: (id: string) => void;
};

export function ComponentRows(props: ComponentProps) {
  const { e, parentIndex } = props;
  const tool = e.rows[parentIndex];
  const rows = tool.components;
  const dragging = useRef(false);
  const present = useIsPresent();
  const reduced = useReducedMotion();
  const error = e.visibleErrors[parentIndex].components;
  return (
    <tr inert={!present}>
      <td colSpan={11} className="p-0">
        <motion.div
          id={`components-${tool.id}`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: reduced ? 0 : 0.18, ease: "easeOut" }}
          className="overflow-hidden"
        >
          <table
            aria-label={`Components of tool ${parentIndex + 1}`}
            className="w-full table-fixed border-separate border-spacing-0"
          >
            <colgroup>
              <col className="w-10" />
              <col className="w-9" />
              <AssemblyColumns />
            </colgroup>
            <Reorder.Group
              as="tbody"
              axis="y"
              values={rows}
              onReorder={(components) => {
                e.commit(e.replace({ ...tool, components }), !dragging.current);
                dragging.current = true;
              }}
            >
              {rows.map((row, i) => (
                <ComponentRow
                  key={row.id}
                  {...props}
                  i={i}
                  endDrag={() => {
                    dragging.current = false;
                  }}
                />
              ))}
            </Reorder.Group>
          </table>
          <div className="flex items-center gap-2 border-b border-border bg-workspace/60 py-1 pl-10">
            <Button
              size="xs"
              variant="ghost"
              className="text-xs text-primary"
              onClick={() => e.addComponent(tool)}
            >
              <Plus />
              Add component
            </Button>
            {error && <span className="text-xs text-destructive">{error}</span>}
          </div>
        </motion.div>
      </td>
    </tr>
  );
}

function ComponentRow({
  e,
  parentIndex,
  i,
  checked,
  toggle,
  endDrag,
}: ComponentProps & { i: number; endDrag: () => void }) {
  const controls = useDragControls();
  const tool = e.rows[parentIndex];
  const { parts } = e.result.tools[parentIndex];
  const errors = e.visibleErrors[parentIndex];
  const rows = tool.components;
  const row = rows[i];
  const number = `${parentIndex + 1}.${i + 1}`;
  const selected = checked.has(row.id);
  const activate = () => e.activate(tool.id, row.id);
  const update = (components: ComponentDraft[]) =>
    e.replace({ ...tool, components });
  return (
    <Reorder.Item
      as="tr"
      value={row}
      dragListener={false}
      dragControls={controls}
      onDragEnd={endDrag}
      className={cn(
        "relative h-10 text-[13px] [&>td]:border-b [&>td]:border-border",
        selected ? "bg-actual-surface" : "bg-workspace hover:bg-muted/50",
      )}
      data-selected={selected}
      onPointerDown={activate}
    >
      <td className="text-subtle">
        <button
          type="button"
          className="flex w-full touch-none cursor-ns-resize! items-center justify-end pr-1"
          title="Drag or use ↑ and ↓"
          aria-label={`Move component ${number}`}
          onPointerDown={(event) => controls.start(event)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            const next = reorder(
              rows,
              i,
              i + (event.key === "ArrowUp" ? -1 : 1),
            );
            if (next !== rows) e.commit(update(next));
          }}
        >
          <GripVertical size={14} />
        </button>
      </td>
      <td className="text-xs font-medium text-subtle tabular-nums">{number}</td>
      <td className="text-center">
        <input
          type="checkbox"
          className={checkbox}
          checked={selected}
          aria-label={`Select component ${number}`}
          onChange={() => toggle(row.id)}
        />
      </td>
      {componentColumns.map((column, col) => {
        const edit = (value: string | null) =>
          update(
            rows.map((c) =>
              c === row
                ? {
                    ...row,
                    [column.id]: column.id === "name" ? (value ?? "") : value,
                  }
                : c,
            ),
          );
        return (
          <Fragment key={column.id}>
            <EditableCell
              rowNumber={number}
              className={column.id === "name" ? "pl-2 text-left" : undefined}
              row={row}
              column={column}
              col={col}
              index={i}
              width={componentColumns.length}
              display={
                column.id === "name"
                  ? row.name || "Component name"
                  : (row[column.id] ?? "—")
              }
              editing={e.editing}
              activate={activate}
              error={errors[`components.${row.id}.${column.id}`]}
              preview={(v) => e.setLive(v === undefined ? undefined : edit(v))}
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
            {col === 0 && (
              <td className="border-l text-center text-xs text-subtle">
                Component
              </td>
            )}
          </Fragment>
        );
      })}
      <VolumeCells value={parts[i]} />
    </Reorder.Item>
  );
}
