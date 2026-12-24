import type { Section } from "@dmr/validations/wellbore";
import { GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import type { RefObject } from "react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import { label, pasteRows } from "@/components/common/data-grid/grid";
import { cn } from "@/lib/utils";
import { columns, numberOf, parse } from "../_lib/model";
import { checkbox } from "./styles";

export function SectionRow({
  rows,
  index,
  selected,
  select,
  activate,
  editing,
  setLive,
  commit,
  errors,
  move,
  endDrag,
  message,
}: {
  rows: Section[];
  index: number;
  selected: boolean;
  select: () => void;
  activate: () => void;
  editing: RefObject<boolean>;
  setLive: (row: Section | undefined) => void;
  commit: (next: Section[]) => void;
  errors: Map<string, string>;
  endDrag: () => void;
  move: (offset: number) => void;
  message: (text: string) => void;
}) {
  const controls = useDragControls();
  const row = rows[index];
  return (
    <Reorder.Item
      as="tr"
      value={row.id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={endDrag}
      className={cn(
        "relative [&>td]:h-12 [&>td]:border-b [&>td]:border-border",
        selected ? "bg-actual-surface" : "bg-background hover:bg-workspace",
      )}
      data-selected={selected}
      onPointerDown={activate}
    >
      <td className={selected ? "text-primary" : "text-subtle"}>
        <button
          type="button"
          className="flex w-full items-center justify-center gap-1 touch-none cursor-ns-resize!"
          aria-label={`Move section ${index + 1}`}
          title="Drag or use ↑ and ↓"
          onPointerDown={(e) => controls.start(e)}
          onKeyDown={(e) => {
            if (["ArrowUp", "ArrowDown"].includes(e.key)) {
              e.preventDefault();
              move(e.key === "ArrowUp" ? -1 : 1);
            }
          }}
        >
          <GripVertical size={14} />
          {index + 1}
        </button>
      </td>
      <td className="text-center">
        <input
          className={checkbox}
          aria-label={`Select row ${index + 1}`}
          type="checkbox"
          checked={selected}
          onChange={select}
        />
      </td>
      {columns.map((column, col) => {
        const key = column.id;
        const value = row[key];
        const display =
          key === "section_type"
            ? label(row.section_type)
            : key === "grade"
              ? row.grade || "—"
              : String(numberOf(row, key) ?? value ?? "—");
        return (
          <EditableCell
            disableEnterNavigation
            className={cn(
              key === "section_type" && "text-left pl-2",
              (key === "top_md" || key === "section_size") && "border-l",
              (key === "section_size" ||
                key === "casing_size" ||
                key === "section_td") &&
                "bg-planned/4",
            )}
            key={key}
            row={row}
            column={column}
            index={index}
            col={col}
            width={columns.length}
            display={display}
            error={errors.get(row.id + key)}
            editing={editing}
            activate={activate}
            preview={(value) =>
              setLive(
                value === undefined
                  ? undefined
                  : { ...row, [key]: value.trim() || null },
              )
            }
            change={(v) =>
              commit(
                rows.map((r) => (r.id === row.id ? { ...r, [key]: v } : r)),
              )
            }
            paste={(text) => {
              const singleCell = !/[\t\r\n]/.test(
                text.replace(/\r?\n$|\r$/, ""),
              );
              try {
                commit(
                  pasteRows(rows, columns, index, col, text, (r) => {
                    // Like typing, a single paste can leave the draft incomplete.
                    if (singleCell) return;
                    const result = parse(r);
                    return result.success
                      ? undefined
                      : result.error.issues[0].message;
                  }),
                );
                return true;
              } catch (e) {
                message(e instanceof Error ? e.message : "Paste failed.");
                return false;
              }
            }}
          />
        );
      })}
    </Reorder.Item>
  );
}
