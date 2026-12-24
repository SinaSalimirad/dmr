import type { Section } from "@dmr/validations/wellbore";
import type { RefObject } from "react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import { label, pasteRows } from "@/components/common/data-grid/grid";
import { cn } from "@/lib/utils";
import { columns, numberOf, parse } from "../_lib/model";

export function SectionRow({
  rows,
  index,
  activate,
  editing,
  setLive,
  commit,
  errors,
  message,
}: {
  rows: Section[];
  index: number;
  activate: () => void;
  editing: RefObject<boolean>;
  setLive: (row: Section | undefined) => void;
  commit: (next: Section[]) => void;
  errors: Map<string, string>;
  message: (text: string) => void;
}) {
  const row = rows[index];
  return (
    <>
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
    </>
  );
}
