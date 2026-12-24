import type { Section } from "@dmr/validations/wellbore";
import type { RefObject } from "react";
import {
  EditableGrid,
  groupHeading,
  heading,
} from "@/components/common/data-grid/editable-grid";
import type { history } from "@/components/common/data-grid/grid";
import { TableHead } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { columns } from "../_lib/model";
import { SectionRow } from "./section-row";

const definitions = columns.map(({ id }) => ({ id }));
export function Sections({
  rows,
  discard,
  stack,
  add,
  save,
  busy,
  dirty,
  commit,
  errors,
  message,
  activate,
  editing,
  setLive,
}: {
  rows: Section[];
  discard: () => void;
  stack: ReturnType<typeof history<Section[]>>;
  add: (source?: Section) => void;
  save: () => Promise<void>;
  busy: boolean;
  dirty: boolean;
  commit: (next: Section[], record?: boolean) => void;
  errors: Map<string, string>;
  message: (s: string) => void;
  activate: (id: string) => void;
  editing: RefObject<boolean>;
  setLive: (row: Section | undefined) => void;
}) {
  return (
    <EditableGrid
      title="Sections"
      label="Wellbore sections"
      item="section"
      empty="Add a section to begin defining the well."
      rows={rows}
      columns={definitions}
      add={add}
      commit={commit}
      save={save}
      discard={discard}
      busy={busy}
      dirty={dirty}
      canSave={dirty && !errors.size}
      stack={stack}
      activate={activate}
      widths={
        <>
          <col className="w-44" />
          <col span={9} />
        </>
      }
      groups={
        <>
          <TableHead className={cn(heading, "pl-2 text-left")} rowSpan={2}>
            Section type
          </TableHead>
          <TableHead
            className={cn(groupHeading, "bg-actual-surface text-primary")}
            colSpan={6}
            scope="colgroup"
          >
            Actual geometry
          </TableHead>
          <TableHead
            className={cn(groupHeading, "bg-planned-surface text-planned")}
            colSpan={3}
            scope="colgroup"
          >
            Planned geometry
          </TableHead>
        </>
      }
      headings={columns.slice(1).map((c) => (
        <TableHead
          className={cn(
            heading,
            (c.id === "top_md" || c.id === "section_size") && "border-l",
          )}
          key={c.id}
        >
          {c.label}
          <span className="block text-[11px] font-normal text-subtle">
            {c.unit}
          </span>
        </TableHead>
      ))}
    >
      {(index) => (
        <SectionRow
          rows={rows}
          index={index}
          activate={() => activate(rows[index].id)}
          editing={editing}
          setLive={setLive}
          commit={commit}
          errors={errors}
          message={message}
        />
      )}
    </EditableGrid>
  );
}
