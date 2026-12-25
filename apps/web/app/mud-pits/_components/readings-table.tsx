import { ChevronRight, Plus } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import {
  GridHeader,
  GridTable,
  gridCard,
  gridRowClass,
  groupHeading,
  heading,
} from "@/components/common/data-grid/editable-grid";
import { cardFooter, checkbox } from "@/components/common/engineering-styles";
import { Button } from "@/components/ui/button";
import { TableBody, TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { Editor } from "../_hooks/use-mud-readings";
import { fmt, includePit, reading, types } from "../_lib/readings";
import { ConfigurationButtons, ConfigurationRow } from "./management";
import { AssignedPits, InventoryColumns } from "./pits-table";
import { systemTone } from "./styles";
import { SystemCells } from "./system-cells";

const totals = ["capacity", "occupied", "active", "reserve", "loop"] as const;
export function ReadingsTable({ e, errors }: { e: Editor; errors: number }) {
  const reduced = useReducedMotion();
  const { rows, dirty, manage, commit, data, panel } = e;
  const locked = dirty || !!panel;

  const outside =
    panel?.kind === "pit" &&
    panel.id &&
    !rows.some((row) => row.id === panel.id);
  const included = new Set(rows.map((r) => r.id));
  const missing = data.pits.filter((p) => !included.has(p.id));
  const visible = e.groups
    .filter(e.isExpanded)
    .flatMap((g) => g.indices.map((i) => rows[i]));
  const count = rows.filter((r) => r.status === "active" && r.in_loop).length;
  return (
    <article
      className={cn(
        gridCard,
        "[&_[data-slot=table-container]]:scroll-pt-[130px]",
      )}
    >
      <GridHeader
        title="Mud systems"
        busy={e.busy}
        dirty={dirty}
        saveLabel={e.system ? "Save system" : "Save readings"}
        canSave={
          dirty &&
          (e.system ? !e.systemError : !!e.result.change) &&
          !e.conflict
        }
        save={e.save}
        discard={e.discard}
        undo={() => e.undo()}
        redo={() => e.undo(true)}
        canUndo={!panel && e.canUndo}
        canRedo={!panel && e.canRedo}
      >
        <ConfigurationButtons
          kind={e.pit ? "pit" : "system"}
          item={e.pit ?? e.group?.system}
          disabled={locked}
          show={manage}
        />
      </GridHeader>
      <GridTable
        label="Mud systems and assigned pits"
        widths={<InventoryColumns />}
        groups={
          <>
            <TableHead
              rowSpan={2}
              className={heading}
              aria-label="Row number"
            />
            <TableHead
              rowSpan={2}
              className={heading}
              aria-label="Select row"
            />
            <TableHead
              rowSpan={2}
              className={heading}
              aria-label="Assigned pits"
            />
            <TableHead rowSpan={2} className={cn(heading, "pl-2 text-left")}>
              Mud system
            </TableHead>
            <TableHead
              scope="col"
              rowSpan={2}
              className={cn(heading, "border-l pl-2 text-left")}
            >
              Type
            </TableHead>
            <TableHead
              scope="colgroup"
              colSpan={7}
              className={cn(groupHeading, "bg-planned-surface text-planned")}
            >
              Surface inventory
            </TableHead>
          </>
        }
        headings={
          <>
            <TableHead className={cn(heading, "border-l")}>Pits</TableHead>
            {["Capacity", "Volume", "Active", "Reserve", "On loop"].map(
              (name, i) => (
                <TableHead
                  key={name}
                  colSpan={i === 4 ? 2 : 1}
                  className={cn(heading, i === 0 && "border-l")}
                >
                  {name}
                  <span className="block text-[11px] font-normal text-subtle">
                    bbl
                  </span>
                </TableHead>
              ),
            )}
          </>
        }
      >
        {e.groups.map((g, parentIndex) => {
          const expanded = e.isExpanded(g);
          const adding =
            panel?.kind === "pit" &&
            !panel.id &&
            panel.systemId === g.system?.id;
          const selected = !e.pit && e.group === g;
          const select = () => e.select({ kind: "system", id: g.id });
          return (
            <TableBody key={g.id} className="relative">
              {panel?.kind === "system" && panel.id === g.id ? (
                <ConfigurationRow
                  e={e}
                  panel={panel}
                  number={String(parentIndex + 1)}
                />
              ) : (
                <tr
                  inert={!!panel || (!!e.system && e.system.id !== g.id)}
                  onPointerDown={select}
                  data-selected={selected}
                  className={cn(
                    gridRowClass(selected),
                    "cursor-pointer text-center",
                  )}
                >
                  <td className={selected ? "text-primary" : "text-subtle"}>
                    {parentIndex + 1}
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      className={checkbox}
                      aria-label={`Select ${g.name}`}
                      checked={selected}
                      onPointerDown={(event) => event.stopPropagation()}
                      onChange={() =>
                        selected ? e.select(undefined) : select()
                      }
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className={cn(
                        "align-middle",
                        systemTone(g.system ? parentIndex : -1),
                      )}
                      aria-label={`Toggle pits for ${g.name}`}
                      aria-expanded={expanded}
                      aria-controls={expanded ? `pits-${g.id}` : undefined}
                      onClick={() => e.toggle(g)}
                    >
                      <ChevronRight
                        size={16}
                        className={cn(
                          "motion-safe:transition-transform",
                          expanded && "rotate-90",
                        )}
                      />
                    </button>
                  </td>
                  {g.system &&
                  (!g.historical || e.system?.id === g.id) &&
                  (!dirty || e.system?.id === g.id) ? (
                    <SystemCells e={e} system={g.system} index={parentIndex} />
                  ) : (
                    <>
                      <td className="pl-2 text-left">
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={select}
                          className="block w-full truncate pr-2 text-left"
                          onDoubleClick={() => {
                            if (g.system) manage({ kind: "system", id: g.id });
                          }}
                          title={g.name}
                        >
                          {g.name}
                        </button>
                        {g.historical && g.system && (
                          <span className="block whitespace-normal text-[11px] text-subtle wrap-anywhere">
                            Now {g.system.name} · {types[g.system.type]}
                          </span>
                        )}
                      </td>
                      <td className="border-l pl-2 text-left">
                        {g.identities.map((s) => types[s.type]).join(" / ") ||
                          "—"}
                      </td>
                    </>
                  )}
                  <td className="border-l">{g.indices.length}</td>
                  {totals.map((k) => (
                    <td
                      key={k}
                      colSpan={k === "loop" ? 2 : 1}
                      className={cn(
                        "bg-planned/4",
                        k === "capacity" && "border-l",
                      )}
                    >
                      {fmt(g.inventory?.[k])}
                    </td>
                  ))}
                </tr>
              )}
              {expanded && (
                <tr>
                  <td className="p-0" colSpan={12}>
                    <motion.div
                      id={`pits-${g.id}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      transition={{
                        duration: reduced ? 0 : 0.18,
                        ease: "easeOut",
                      }}
                      className="overflow-clip"
                    >
                      {(g.indices.length > 0 || adding) && (
                        <AssignedPits
                          e={e}
                          group={g}
                          adding={adding ? panel : null}
                          visible={visible}
                          parentIndex={parentIndex}
                        />
                      )}
                      {!adding && (
                        <div className="flex items-center gap-2 border-b border-border bg-workspace/60 py-1 pl-10">
                          <Button
                            size="xs"
                            disabled={locked}
                            aria-label={`Add pit to ${g.name}`}
                            variant="ghost"
                            className="text-xs text-primary"
                            onClick={() =>
                              manage({
                                kind: "pit",
                                systemId: g.system?.id,
                              })
                            }
                          >
                            <Plus />
                            Add pit
                          </Button>
                        </div>
                      )}
                    </motion.div>
                  </td>
                </tr>
              )}
            </TableBody>
          );
        })}
        {panel && outside && (
          <TableBody>
            <ConfigurationRow panel={panel} e={e} number="Pit" />
          </TableBody>
        )}
      </GridTable>
      {!e.groups.length && !panel && (
        <p className="px-5 pt-4 text-subtle">
          Add a system to start adding pits.
        </p>
      )}
      {missing.length > 0 && (
        <div
          inert={!!panel || !!e.system}
          className="flex flex-wrap gap-3 p-3 text-xs"
        >
          Not in this report:{" "}
          {missing.map((p) => (
            <span key={p.id}>
              <button
                type="button"
                className="text-primary"
                onClick={() => {
                  const added = reading(p);
                  commit(includePit(data, rows, added));
                  e.reveal(added);
                }}
              >
                + Include {p.name}
              </button>{" "}
              <ConfigurationButtons
                kind="pit"
                item={p}
                show={manage}
                disabled={locked}
              />
            </span>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center">
        <button
          type="button"
          disabled={locked}
          onClick={() => manage({ kind: "system" })}
          className="flex w-full items-center gap-2 px-5 py-4 font-medium text-primary enabled:hover:bg-workspace disabled:opacity-50"
        >
          <Plus size={16} />
          Add mud system
        </button>
        {dirty && !e.system && (
          <span className="px-5 text-xs text-subtle">
            Save or discard before editing configuration.
          </span>
        )}
      </div>
      <footer className={cardFooter}>
        <span>
          {e.systems.length} {e.systems.length === 1 ? "system" : "systems"} ·{" "}
          {rows.length} {rows.length === 1 ? "pit" : "pits"}
        </span>
        {errors > 0 && (
          <span role="alert" className="text-destructive">
            {errors} {errors === 1 ? "error" : "errors"}
          </span>
        )}
        <span>
          On loop{" "}
          <b className="text-foreground">
            {count} {count === 1 ? "pit" : "pits"}
          </b>
        </span>
      </footer>
    </article>
  );
}
