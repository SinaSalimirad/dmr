import { EditableCell } from "@/components/common/data-grid/editable-cell";
import {
  gridRowClass,
  heading,
} from "@/components/common/data-grid/editable-grid";
import { label } from "@/components/common/data-grid/grid";
import { checkbox } from "@/components/common/engineering-styles";
import { cn } from "@/lib/utils";
import type { Editor } from "../_hooks/use-mud-readings";
import {
  columns,
  effectiveSystem,
  fmt,
  type Group,
  type Panel,
  pasteReadings,
  update,
} from "../_lib/readings";
import { Fill, Routing, SystemSelect } from "./cells";

import { ConfigurationRow } from "./management";

const headings = [
  { id: "name", label: "Pit name", unit: "" },
  ...columns,
  { id: "fill", label: "Fill level", unit: "%" },
  { id: "free", label: "Free", unit: "bbl" },
];
export function InventoryColumns() {
  return (
    <>
      <col className="w-8" />
      <col className="w-36" />
      <col className="w-32" />
      <col className="w-28" />
      <col span={3} />
      <col className="w-28" />
      <col className="w-16" />
      <col />
    </>
  );
}
export function AssignedPits({
  e,
  group,
  visible,
  parentIndex,
  adding,
}: {
  e: Editor;
  group: Group;
  parentIndex: number;
  adding: Panel | null;
  visible: Editor["rows"];
}) {
  const {
    rows,
    data: { systems },
    commit,
    editing,
    dirty,
    message,
  } = e;
  return (
    <table
      aria-label={`Assigned pits of ${group.name}`}
      className="w-full table-fixed border-separate border-spacing-0"
    >
      <colgroup>
        <col className="w-10" />
        <col className="w-9" />
        <InventoryColumns />
      </colgroup>
      <thead className="sticky top-[82px] z-2 bg-workspace">
        <tr>
          <th colSpan={3} className={heading} aria-label="Pit number" />
          {headings.map((h) => (
            <th
              key={h.id}
              className={cn(
                heading,
                h.id === "name" && "pl-2 text-left",
                ["status", "fill"].includes(h.id) && "border-l",
              )}
            >
              {h.label}
              <span className="block text-[11px] font-normal text-subtle">
                {h.unit}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {group.indices.map((index, childIndex) => {
          const number = `${parentIndex + 1}.${childIndex + 1}`;
          const row = rows[index];
          if (e.panel?.kind === "pit" && e.panel.id === row.id)
            return (
              <ConfigurationRow
                key={row.id}
                panel={e.panel}
                e={e}
                number={number}
              />
            );
          const { errors, level } = e.result.details[index];
          const options = systems.map((s) => {
            const saved = effectiveSystem(row, s);
            return {
              ...saved,
              current:
                saved.name !== s.name || saved.type !== s.type ? s : undefined,
            };
          });
          const systemName = options.find((s) => s.id === row.system)?.name;
          const select = () => e.select({ kind: "pit", id: row.id });
          const selected = e.pit?.id === row.id;
          return (
            <tr
              key={row.id}
              inert={!!e.panel || !!e.system}
              onPointerDown={select}
              data-selected={selected}
              className={cn(gridRowClass(selected), "text-center")}
            >
              <td className={selected ? "text-primary" : "text-subtle"}>
                {number}
              </td>
              <td>
                <input
                  type="checkbox"
                  className={checkbox}
                  aria-label={`Select pit ${number} · ${row.name}`}
                  checked={selected}
                  onPointerDown={(event) => event.stopPropagation()}
                  onChange={() => (selected ? e.select(undefined) : select())}
                />
              </td>
              <td />
              <td className="pl-2 text-left">
                <button
                  type="button"
                  aria-pressed={selected}
                  className="block w-full truncate text-left"
                  onDoubleClick={() => e.manage({ kind: "pit", id: row.id })}
                  title={row.name}
                  onClick={select}
                >
                  {row.name}
                </button>
              </td>
              {columns.map((column, col) => {
                const key = column.id;
                const change = (value: string | null) => {
                  if (key === "system") return e.assign(row.id, value);
                  const next = { ...row };
                  update(next, key, value);
                  commit(rows.map((p) => (p.id === row.id ? next : p)));
                };
                return (
                  <EditableCell
                    key={key}
                    row={row}
                    column={column}
                    index={childIndex}
                    rowNumber={number}
                    col={col}
                    width={columns.length}
                    preview={
                      key === "volume" || key === "weight"
                        ? (value) => e.preview(row.id, key, value)
                        : undefined
                    }
                    activate={select}
                    editing={editing}
                    change={change}
                    display={
                      key === "status"
                        ? label(row.status)
                        : key === "capacity"
                          ? fmt(row.capacity, 4)
                          : key === "in_loop"
                            ? "Off"
                            : String(row[key] ?? "—")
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
                      key === "status" && "border-l",
                      key === "capacity" && "text-subtle",
                      key === "in_loop" &&
                        row.status !== "active" &&
                        "text-subtle",
                    )}
                    control={
                      key === "system"
                        ? (open, setOpen) => (
                            <SystemSelect
                              {...{
                                row,
                                options,
                                open,
                                setOpen,
                                change,
                              }}
                            />
                          )
                        : key === "in_loop"
                          ? (open, setOpen) => (
                              <Routing {...{ row, open, setOpen, change }} />
                            )
                          : undefined
                    }
                    error={
                      (dirty && !e.system) || row.old ? errors[key] : undefined
                    }
                    paste={(text) => {
                      try {
                        const pasted = pasteReadings(
                          visible,
                          systems,
                          visible.indexOf(row),
                          col,
                          text,
                        );
                        const byId = new Map(pasted.map((r) => [r.id, r]));
                        commit(rows.map((r) => byId.get(r.id) ?? r));
                        return true;
                      } catch (e) {
                        message(
                          e instanceof Error ? e.message : "Paste failed.",
                        );
                        return false;
                      }
                    }}
                  />
                );
              })}
              <td className="border-l bg-planned/4">
                <Fill row={e.current[index]} level={level} />
              </td>
              <td className="bg-planned/4">{fmt(level?.free)}</td>
            </tr>
          );
        })}
        {adding && (
          <ConfigurationRow
            panel={adding}
            e={e}
            number={`${parentIndex + 1}.${group.indices.length + 1}`}
          />
        )}
      </tbody>
    </table>
  );
}
