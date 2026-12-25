import {
  getCoreRowModel,
  type RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { Copy, GripVertical, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { type ReactNode, useRef, useState } from "react";
import type { history } from "@/components/common/data-grid/grid";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import {
  card,
  cardFooter,
  cardHeader,
  cardTitle,
  checkbox,
} from "../engineering-styles";

export const heading =
  "relative h-12 border-b border-border bg-workspace p-1 text-center text-xs font-semibold text-foreground";
export const groupHeading = cn(heading, "h-[34px] border-l");
export const gridCard = cn(
  card,
  "[&_[data-slot=table-container]]:max-h-[49vh] [&_[data-slot=table-container]]:scroll-pt-[90px]",
);
export function gridRowClass(selected: boolean) {
  return cn(
    "relative [&>td]:h-12 [&>td]:border-b [&>td]:border-border",
    selected ? "bg-actual-surface" : "bg-background hover:bg-workspace",
  );
}

export function GridTable({
  label,
  widths,
  groups,
  headings,
  children,
}: {
  label: string;
  widths: ReactNode;
  groups: ReactNode;
  headings: ReactNode;
  children: ReactNode;
}) {
  return (
    <Table
      aria-label={label}
      className="min-w-[890px] text-[13px] table-fixed border-separate border-spacing-0"
    >
      <colgroup>
        <col className="w-10" />
        <col className="w-9" />
        {widths}
      </colgroup>
      <TableHeader className="sticky top-0 z-3">
        <TableRow>{groups}</TableRow>
        <TableRow>{headings}</TableRow>
      </TableHeader>
      {children}
    </Table>
  );
}

export function GridHeader({
  title,
  children,
  busy,
  dirty,
  canSave,
  save,
  saveLabel = "Save",
  discard,
  canUndo,
  canRedo,
  undo,
  redo,
}: {
  title: string;
  children?: ReactNode;
  busy: boolean;
  dirty: boolean;
  canSave: boolean;
  save: () => Promise<unknown>;
  saveLabel?: string;
  discard: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
}) {
  return (
    <header className={cardHeader}>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className={cardTitle}>{title}</h3>
        {dirty && <b className="text-xs text-primary">Unsaved preview</b>}
      </div>
      <div className="flex flex-wrap gap-1">
        {children}
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Undo"
          title="Undo"
          disabled={busy || !canUndo}
          onClick={undo}
        >
          <Undo2 />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Redo"
          title="Redo"
          disabled={busy || !canRedo}
          onClick={redo}
        >
          <Redo2 />
        </Button>
        <Separator
          orientation="vertical"
          className="mx-2 h-6 w-px self-center bg-subtle/70"
        />
        <Button
          size="sm"
          variant="outline"
          disabled={busy || !dirty}
          onClick={discard}
        >
          Discard
        </Button>
        <Button size="sm" disabled={busy || !canSave} onClick={save}>
          {busy ? "Saving…" : saveLabel}
        </Button>
      </div>
    </header>
  );
}

export function EditableGrid<T extends { id: string }>({
  title,
  label,
  item,
  rows,
  columns,
  widths,
  groups,
  headings,
  subRows,
  subSelection,
  children,
  empty,
  footer,
  add,
  commit,
  save,
  discard,
  busy,
  dirty,
  canSave,
  stack,
  activate,
}: {
  title: string;
  label: string;
  item: string;
  rows: T[];
  columns: { id: string }[];
  widths: ReactNode;
  groups: ReactNode;
  headings: ReactNode;
  subRows?: (
    index: number,
    checked: ReadonlySet<string>,
    toggle: (id: string) => void,
  ) => ReactNode;
  subSelection?: {
    item: string;
    children: (row: T) => { id: string }[];
    remove: (row: T, checked: ReadonlySet<string>) => T;
    duplicate: (row: T, id: string) => void;
  };
  children: (index: number) => ReactNode;
  empty: string;
  footer?: ReactNode;
  add: (source?: T) => void;
  commit: (next: T[], record?: boolean) => void;
  save: () => Promise<unknown>;
  discard: () => void;
  busy: boolean;
  dirty: boolean;
  canSave: boolean;
  stack: ReturnType<typeof history<T[]>>;
  activate: (id: string) => void;
}) {
  "use no memo";
  const dragRecorded = useRef(false);
  const [selection, set] = useState<RowSelectionState>({});
  const table = useReactTable({
    data: rows,
    columns,
    getRowId: (r) => r.id,
    getCoreRowModel: getCoreRowModel(),
    state: { rowSelection: selection },
    onRowSelectionChange: set,
  });
  const selectedRows = table.getSelectedRowModel().rows;
  // Selecting a tool includes its children, but it remains one action target.
  const rowGroups = rows.map((row) => {
    const ids = subSelection?.children(row).map((child) => child.id) ?? [];
    const checked = new Set(
      ids.filter((id) => selection[row.id] || selection[id]),
    );
    return {
      row,
      ids,
      checked,
      partial: !selection[row.id] && checked.size > 0,
    };
  });
  const partial = rowGroups.filter((group) => group.partial);
  const componentCount = partial.reduce(
    (total, group) => total + group.checked.size,
    0,
  );
  const count = selectedRows.length + componentCount;
  const selectedItem = componentCount
    ? selectedRows.length
      ? "row"
      : subSelection?.item
    : item;
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;

  function toggleParent(index: number) {
    const { row, ids } = rowGroups[index];
    const next = { ...selection };
    for (const id of ids) delete next[id];
    if (selection[row.id]) delete next[row.id];
    else next[row.id] = true;
    set(next);
  }
  function toggleChild(index: number, id: string) {
    const { row, checked } = rowGroups[index];
    const next = { ...selection };
    // Unchecking one child must never leave the parent marked for deletion.
    if (selection[row.id]) {
      delete next[row.id];
      for (const child of checked) next[child] = true;
    }
    if (checked.has(id)) delete next[id];
    else next[id] = true;
    set(next);
  }
  function removeSelected() {
    commit(
      rowGroups.flatMap(({ row, checked, partial }) => {
        if (selection[row.id]) return [];
        return [
          partial && subSelection ? subSelection.remove(row, checked) : row,
        ];
      }),
    );
    set({});
  }
  function duplicateSelected() {
    if (count !== 1) return;
    if (selectedRows.length) add(selectedRows[0].original);
    else if (subSelection) {
      const { row, checked } = partial[0];
      subSelection.duplicate(row, Array.from(checked)[0]);
      set({});
    }
  }
  const model = table.getRowModel();
  return (
    <article className={gridCard}>
      <GridHeader
        title={title}
        busy={busy}
        dirty={dirty}
        canSave={canSave}
        save={save}
        discard={discard}
        canUndo={stack.canUndo}
        canRedo={stack.canRedo}
        undo={() => commit(stack.undo(rows), false)}
        redo={() => commit(stack.redo(rows), false)}
      >
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Delete selected ${selectedItem}s`}
          title={`Delete selected ${selectedItem}s`}
          disabled={!count}
          onClick={removeSelected}
        >
          <Trash2 />
        </Button>
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={`Duplicate selected ${selectedItem}`}
          title={`Duplicate selected ${selectedItem}`}
          disabled={count !== 1}
          onClick={duplicateSelected}
        >
          <Copy />
        </Button>
      </GridHeader>
      <Reorder.Group
        as="div"
        className="min-w-0"
        axis="y"
        values={rows.map((r) => r.id)}
        onReorder={(ids) => {
          // A drag can cross several rows but should undo in one step.
          commit(
            ids.map((id) => model.rowsById[id].original),
            !dragRecorded.current,
          );
          dragRecorded.current = true;
        }}
      >
        <GridTable
          label={label}
          widths={widths}
          groups={
            <>
              <TableHead
                className={heading}
                rowSpan={2}
                aria-label={`Move ${item}`}
              />
              <TableHead className={heading} rowSpan={2}>
                <input
                  aria-label="Select all"
                  className={checkbox}
                  type="checkbox"
                  disabled={!rows.length}
                  checked={allSelected}
                  ref={(n) => {
                    if (n) n.indeterminate = count > 0 && !allSelected;
                  }}
                  onChange={() =>
                    set(
                      allSelected
                        ? {}
                        : Object.fromEntries(rows.map((r) => [r.id, true])),
                    )
                  }
                />
              </TableHead>
              {groups}
            </>
          }
          headings={headings}
        >
          {model.rows.map((r) => (
            <GridRow
              key={r.id}
              id={r.id}
              subRows={subRows?.(r.index, rowGroups[r.index].checked, (id) =>
                toggleChild(r.index, id),
              )}
              item={item}
              index={r.index}
              selected={r.getIsSelected()}
              partial={rowGroups[r.index].partial}
              select={() => toggleParent(r.index)}
              activate={() => activate(r.id)}
              endDrag={() => {
                dragRecorded.current = false;
              }}
              move={(offset) => {
                const to = r.index + offset;
                if (!rows[to]) return;
                const next = rows.slice();
                next.splice(r.index, 1);
                next.splice(to, 0, r.original);
                commit(next);
              }}
            >
              {children(r.index)}
            </GridRow>
          ))}
        </GridTable>
      </Reorder.Group>
      {!rows.length && <p className="px-5 pt-4 text-subtle">{empty}</p>}
      <button
        type="button"
        className="flex w-full items-center gap-2 px-5 py-4 font-medium text-primary hover:bg-workspace"
        onClick={() => add()}
      >
        <Plus size={16} />
        Add {item}
      </button>
      <footer className={cardFooter}>
        <span>
          {rows.length} {item}
          {rows.length === 1 ? "" : "s"} · {count}{" "}
          {componentCount ? `${selectedItem}${count === 1 ? "" : "s"} ` : ""}
          selected
        </span>
        {footer}
      </footer>
    </article>
  );
}

function GridRow({
  id,
  item,
  index,
  selected,
  partial,
  select,
  activate,
  move,
  endDrag,
  subRows,
  children,
}: {
  id: string;
  item: string;
  index: number;
  selected: boolean;
  partial: boolean;
  select: () => void;
  activate: () => void;
  move: (offset: number) => void;
  endDrag: () => void;
  subRows?: ReactNode;
  children: ReactNode;
}) {
  const controls = useDragControls();

  return (
    <Reorder.Item
      as="tbody"
      value={id}
      dragListener={false}
      dragControls={controls}
      onDragEnd={endDrag}
      className="relative"
    >
      <tr
        className={gridRowClass(selected)}
        data-selected={selected}
        onPointerDown={activate}
      >
        <td className={selected ? "text-primary" : "text-subtle"}>
          <button
            type="button"
            className="flex w-full items-center justify-center gap-1 touch-none cursor-ns-resize!"
            aria-label={`Move ${item} ${index + 1}`}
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
            ref={(node) => {
              if (node) node.indeterminate = partial;
            }}
            onChange={select}
          />
        </td>
        {children}
      </tr>
      {subRows}
    </Reorder.Item>
  );
}
