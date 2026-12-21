import { WELLBORE_SECTION_TYPE } from "@dmr/constants";
import { GripVertical } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import { useRef } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TableCell } from "@/components/ui/table";

const sectionTypes = WELLBORE_SECTION_TYPE.map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1).replaceAll("_", " "),
}));

export const actual = [
  ["top_md", "Top MD"],
  ["bottom_md", "Bottom MD"],
  ["outer_diameter", "OD"],
  ["bore_diameter", "Bore diameter"],
  ["linear_weight", "Linear weight"],
  ["grade", "Grade"],
] as const;
export const planned = [
  ["section_size", "Section size"],
  ["casing_size", "Casing size"],
  ["section_td", "Section TD"],
] as const;
const fields = [...actual, ...planned];
export type Section = {
  id: string;
  section_type: (typeof WELLBORE_SECTION_TYPE)[number];
} & Partial<Record<(typeof fields)[number][0], string | null>>;

type Props = {
  row: Section;
  number: number;
  selected: boolean;
  onSelect: () => void;
  onChange: (row: Section) => void;
  onMove: (offset: number) => void;
};

export function SectionRow({
  row,
  number,
  selected,
  onSelect,
  onChange,
  onMove,
}: Props) {
  const controls = useDragControls();
  const start = useRef("");
  return (
    <Reorder.Item
      as="tr"
      value={row.id}
      dragListener={false}
      dragControls={controls}
      whileDrag={{ zIndex: 10, boxShadow: "0 6px 16px #0f172a24" }}
      data-selected={selected}
      className="relative bg-background hover:bg-muted/50 data-[selected=true]:bg-blue-50 dark:data-[selected=true]:bg-blue-950"
    >
      <TableCell className="p-0">
        <button
          type="button"
          aria-label={`Move section ${number}`}
          title="Drag or use ↑ and ↓ to reorder"
          className="grid size-10 touch-none cursor-grab place-items-center text-slate-500 hover:text-blue-600 active:cursor-grabbing"
          onPointerDown={(event) => controls.start(event)}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            onMove(event.key === "ArrowUp" ? -1 : 1);
          }}
        >
          <GripVertical size={17} />
        </button>
      </TableCell>
      <TableCell>
        <label className="flex cursor-pointer items-center justify-center gap-2">
          <input
            type="checkbox"
            className="size-4 align-middle accent-blue-600"
            aria-label={`Select section ${number}`}
            checked={selected}
            onChange={onSelect}
          />
          <span className="w-5 text-center text-foreground/60 tabular-nums">
            {number}
          </span>
        </label>
      </TableCell>
      <TableCell className="p-0">
        <Select
          items={sectionTypes}
          value={row.section_type}
          onValueChange={(type) => {
            if (type !== null) onChange({ ...row, section_type: type });
          }}
        >
          <SelectTrigger
            aria-label={`Section type ${number}`}
            className="w-full min-w-0 rounded-none border-0 px-2 shadow-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset data-[size=default]:h-10 data-popup-open:ring-2 data-popup-open:ring-blue-600 data-popup-open:ring-inset"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent
            side="bottom"
            align="start"
            alignItemWithTrigger={false}
            className="bg-background text-foreground"
          >
            {sectionTypes.map(({ value, label }) => (
              <SelectItem
                key={value}
                value={value}
                className="data-highlighted:bg-muted"
              >
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      {fields.map(([key, label]) => (
        <TableCell className="p-0" key={key}>
          <input
            aria-label={`${label} ${number}`}
            value={row[key] ?? ""}
            placeholder="—"
            inputMode={key === "grade" ? "text" : "decimal"}
            maxLength={key === "grade" ? 64 : undefined}
            className="block h-10 w-full min-w-0 bg-transparent px-2 text-center tabular-nums outline-none focus:bg-background focus:ring-2 focus:ring-blue-600 focus:ring-inset"
            onChange={(event) =>
              onChange({ ...row, [key]: event.target.value || null })
            }
            onFocus={(event) => {
              start.current = event.currentTarget.value;
              event.currentTarget.select();
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              if (event.key === "Escape")
                onChange({ ...row, [key]: start.current || null });
              if (event.key === "Enter" || event.key === "Escape")
                event.currentTarget.blur();
            }}
          />
        </TableCell>
      ))}
    </Reorder.Item>
  );
}
