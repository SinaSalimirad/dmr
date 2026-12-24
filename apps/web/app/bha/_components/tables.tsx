import { Tooltip } from "@base-ui/react/tooltip";
import { ChevronRight } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { EditableCell } from "@/components/common/data-grid/editable-cell";
import {
  EditableGrid,
  groupHeading,
  heading,
} from "@/components/common/data-grid/editable-grid";
import { label } from "@/components/common/data-grid/grid";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { fmt, md } from "../../hydraulics/_lib/model";
import type { Editor } from "../_hooks/use-bha-editor";
import {
  common,
  componentColumns,
  detailed,
  duplicate,
  pasteTools,
  toolColumns,
  toolName,
} from "../_lib/assembly";
import {
  AssemblyColumns,
  ComponentRows,
  outputs,
  VolumeCells,
} from "./components-table";

const definitions = toolColumns.map(({ id }) => ({ id }));
const headings = [...toolColumns.slice(1), ...outputs];

function RequiredMark() {
  return (
    <span className="text-destructive" title="Required">
      {" "}
      *
    </span>
  );
}

export function Tables({ e, discard }: { e: Editor; discard: () => void }) {
  const { rows, result, commit } = e;
  const errorCount = e.visibleErrors.reduce(
    (sum, errors) => sum + Object.keys(errors).length,
    0,
  );
  return (
    <Tooltip.Provider>
      <EditableGrid
        key={e.day.revision}
        title="Assembly tools"
        label="Assembly tools"
        item="tool"
        empty="Add a tool to start the assembly."
        rows={rows}
        columns={definitions}
        activate={e.activate}
        add={e.add}
        commit={commit}
        save={e.save}
        discard={discard}
        busy={e.busy}
        dirty={e.dirty}
        canSave={e.canSave}
        stack={e.stack}
        widths={<AssemblyColumns />}
        groups={
          <>
            <TableHead
              rowSpan={2}
              className={heading}
              aria-label="Components"
            />
            <TableHead rowSpan={2} className={cn(heading, "pl-2 text-left")}>
              {toolColumns[0].label}
              {toolColumns[0].required && <RequiredMark />}
              {rows.some(e.isExpanded) && (
                <span className="block text-[11px] font-normal text-subtle">
                  {componentColumns[0].label}
                  {componentColumns[0].required && <RequiredMark />}
                </span>
              )}
            </TableHead>
            <TableHead
              scope="colgroup"
              colSpan={4}
              className={cn(groupHeading, "bg-actual-surface text-primary")}
            >
              Tool geometry
            </TableHead>
            <TableHead
              scope="colgroup"
              colSpan={outputs.length}
              className={cn(groupHeading, "bg-planned-surface text-planned")}
            >
              Calculated
            </TableHead>
          </>
        }
        headings={headings.map((c) => (
          <TableHead
            key={c.id}
            className={cn(
              heading,
              (c.id === "geometry_mode" || c.id === outputs[0].id) &&
                "border-l",
            )}
          >
            {c.id === "geometry_mode" ? "Mode" : c.label}
            {"required" in c && c.required && <RequiredMark />}
            {c.unit && (
              <span className="block text-[11px] font-normal text-subtle">
                {c.unit}
              </span>
            )}
          </TableHead>
        ))}
        subSelection={{
          item: "component",
          children: (row) => row.components,
          remove: (parent, checked) => ({
            ...parent,
            components: parent.components.filter((c) => !checked.has(c.id)),
          }),
          duplicate: (parent, id) => {
            const index = parent.components.findIndex((c) => c.id === id);
            if (index < 0) return;
            const copy = duplicate(parent.components[index]);
            const components = parent.components.slice();
            components.splice(index + 1, 0, copy);
            commit(e.replace({ ...parent, components }));
            e.activate(parent.id, copy.id);
          },
        }}
        subRows={(index, checked, toggle) => (
          <AnimatePresence initial={false}>
            {e.isExpanded(rows[index]) && (
              <ComponentRows
                key={rows[index].id}
                e={e}
                parentIndex={index}
                checked={checked}
                toggle={toggle}
              />
            )}
          </AnimatePresence>
        )}
        footer={
          <>
            {errorCount > 0 && (
              <span role="alert" className="text-destructive">
                {errorCount} {errorCount === 1 ? "error" : "errors"}
              </span>
            )}
            {rows.length > 0 && result.assembly?.top != null && (
              <span>
                Top MD{" "}
                <b className="text-foreground">{md(result.assembly.top)} ft</b>{" "}
                · Bottom MD{" "}
                <b className="text-foreground">
                  {md(result.assembly.bottom)} ft
                </b>
              </span>
            )}
          </>
        }
      >
        {(i) => <ToolRow e={e} i={i} />}
      </EditableGrid>
    </Tooltip.Provider>
  );
}

function ToolRow({ e, i }: { e: Editor; i: number }) {
  const { rows, result, commit } = e;
  const row = rows[i];
  const expanded = e.isExpanded(row);
  const { geometry, value } = result.tools[i];
  const parts = value?.components;
  const derived = {
    length: geometry?.length,
    outer_diameter: parts && common(parts, "outer_diameter"),
    inner_diameter: parts && common(parts, "inner_diameter"),
  };
  const activate = () => e.activate(row.id);
  return (
    <>
      <td className="text-center">
        {row.geometry_mode === "detailed" && (
          <button
            type="button"
            className="align-middle text-primary"
            aria-label={`Toggle components for tool ${i + 1}`}
            aria-expanded={expanded}
            aria-controls={expanded ? `components-${row.id}` : undefined}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => {
              activate();
              e.setExpanded(row.id, !expanded);
            }}
          >
            <ChevronRight
              size={16}
              className={cn(
                "motion-safe:transition-transform",
                expanded && "rotate-90",
              )}
            />
          </button>
        )}
      </td>

      {toolColumns.map((column, col) => {
        const id = column.id,
          locked = column.disabled?.(row);
        const computed = derived[id as keyof typeof derived];
        const display = locked
          ? typeof computed === "string"
            ? computed
            : fmt(computed, 4, 0)
          : id === "tool_type"
            ? toolName(row.tool_type)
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
            className={cn(
              id === "tool_type" && "pl-2 text-left",

              id === "geometry_mode" && "border-l pl-2 text-left",
              locked && "text-primary",
            )}
            editing={e.editing}
            activate={activate}
            error={e.visibleErrors[i][id]}
            preview={(v) =>
              e.setLive(
                v === undefined ? undefined : e.replace({ ...row, [id]: v }),
              )
            }
            change={(v) => {
              if (id === "geometry_mode") {
                if (v === "simple") e.setConversion(row);
                else {
                  const next = detailed(row);
                  commit(e.replace(next));
                  e.setExpanded(row.id, true);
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
      <VolumeCells value={geometry} />
    </>
  );
}
