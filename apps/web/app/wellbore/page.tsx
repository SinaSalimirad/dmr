"use client";

import { Check, Layers, Plus, Trash2, Undo2 } from "lucide-react";
import { Reorder } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Table, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { actual, planned, type Section, SectionRow } from "./section-row";

const storageKey = "dmr:wellbore:draft:v1";

export default function Wellbore() {
  const [rows, setRows] = useState<Section[]>([]);
  const [saved, setSaved] = useState<Section[]>([]);
  const [selection, setSelection] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const dirty = JSON.stringify(rows) !== JSON.stringify(saved);

  useEffect(() => {
    try {
      const data = localStorage.getItem(storageKey);
      const initial: Section[] = data ? JSON.parse(data) : [];
      if (
        !Array.isArray(initial) ||
        initial.some((row) => !row?.id || !row.section_type)
      )
        throw new Error();
      setRows(initial);
      setSaved(initial);
    } catch {
      setError("Could not load the local draft.");
    } finally {
      setReady(true);
    }
  }, []);

  function replace(next: Section[]) {
    setRows(next);
    setSelection([]);
    setError("");
  }

  function addSection() {
    const section: Section = {
      id: crypto.randomUUID(),
      section_type: "conductor",
    };
    setRows((current) => [...current, section]);
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(rows));
      setSaved(rows);
      replace(rows);
    } catch {
      setError("Could not save the draft in this browser.");
    }
  }

  function move(index: number, offset: number) {
    const target = index + offset;
    if (target < 0 || target >= rows.length) return;
    const next = rows.slice();
    next.splice(target, 0, ...next.splice(index, 1));
    setRows(next);
  }

  const byId = new Map(rows.map((row) => [row.id, row]));
  return (
    <section
      aria-label="Wellbore"
      className="min-w-0 space-y-3 p-3 font-sans sm:p-6"
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={!ready}
            onClick={addSection}
          >
            <Plus />
            Add Section
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={!selection.length}
            onClick={() =>
              replace(rows.filter((row) => !selection.includes(row.id)))
            }
          >
            <Trash2 />
            Delete{selection.length > 0 && ` (${selection.length})`}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <output className="mr-2 text-xs text-foreground/60">
            {error || (dirty ? "Unsaved local draft" : "Local draft only")}
          </output>
          <Button
            size="sm"
            variant="ghost"
            disabled={!dirty}
            onClick={() => replace(saved)}
          >
            <Undo2 />
            Discard
          </Button>
          <Button
            size="sm"
            className="bg-blue-600 text-white hover:bg-blue-700"
            disabled={!dirty}
            onClick={save}
          >
            <Check />
            Save Changes
          </Button>
        </div>
      </header>
      <div className="overflow-hidden rounded-lg border border-slate-300 dark:border-slate-700">
        <Table
          aria-label="Wellbore sections"
          className="min-w-328 table-fixed border-separate border-spacing-0 [&_th]:border-b [&_th:not(:last-child)]:border-r [&_td:not(:last-child)]:border-r [&_tbody_tr:not(:last-child)_td]:border-b [&_th]:border-slate-300 [&_td]:border-slate-300 dark:[&_th]:border-slate-700 dark:[&_td]:border-slate-700"
        >
          <colgroup>
            <col className="w-11" />
            <col className="w-20" />
            <col className="w-52" />
            <col span={actual.length + planned.length} />
          </colgroup>
          <TableHeader className="bg-muted/70 text-xs">
            <TableRow>
              <TableHead rowSpan={2} aria-label="Reorder" />
              <TableHead rowSpan={2}>
                <div className="flex items-center justify-center gap-2">
                  <input
                    type="checkbox"
                    aria-label="Select all sections"
                    className="size-4 align-middle accent-blue-600"
                    disabled={!rows.length}
                    checked={!!rows.length && selection.length === rows.length}
                    ref={(node) => {
                      if (node)
                        node.indeterminate =
                          selection.length > 0 &&
                          selection.length < rows.length;
                    }}
                    onChange={(event) =>
                      setSelection(
                        event.target.checked ? rows.map((row) => row.id) : [],
                      )
                    }
                  />
                  <span className="w-5 text-center">#</span>
                </div>
              </TableHead>
              <TableHead rowSpan={2}>Section type</TableHead>
              <TableHead
                scope="colgroup"
                className="text-center"
                colSpan={actual.length}
              >
                Actual geometry
              </TableHead>
              <TableHead
                scope="colgroup"
                className="text-center"
                colSpan={planned.length}
              >
                Planned geometry
              </TableHead>
            </TableRow>
            <TableRow>
              {[...actual, ...planned].map(([key, title]) => (
                <TableHead key={key} className="h-9 text-center">
                  {title}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <Reorder.Group
            as="tbody"
            axis="y"
            values={[...byId.keys()]}
            onReorder={(ids) => {
              const ordered = ids.flatMap((id) => byId.get(id) ?? []);
              if (ordered.length === rows.length) setRows(ordered);
            }}
          >
            {rows.map((row, index) => (
              <SectionRow
                key={row.id}
                row={row}
                number={index + 1}
                selected={selection.includes(row.id)}
                onSelect={() =>
                  setSelection(
                    selection.includes(row.id)
                      ? selection.filter((id) => id !== row.id)
                      : [...selection, row.id],
                  )
                }
                onChange={(updated) =>
                  setRows(
                    rows.map((item) =>
                      item.id === updated.id ? updated : item,
                    ),
                  )
                }
                onMove={(offset) => move(index, offset)}
              />
            ))}
          </Reorder.Group>
        </Table>
        {!ready && (
          <p className="py-12 text-center text-sm text-foreground/60">
            Loading…
          </p>
        )}
        {ready && !rows.length && (
          <Empty className="px-4 py-12">
            <EmptyHeader>
              <EmptyMedia
                variant="icon"
                className="bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
              >
                <Layers aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>No wellbore sections</EmptyTitle>
              <EmptyDescription className="text-foreground/60">
                Add your first section to define the wellbore geometry.
              </EmptyDescription>
            </EmptyHeader>
            <Button
              size="sm"
              className="bg-blue-600 text-white hover:bg-blue-700"
              onClick={addSection}
            >
              <Plus /> Add Section
            </Button>
          </Empty>
        )}
      </div>
    </section>
  );
}
