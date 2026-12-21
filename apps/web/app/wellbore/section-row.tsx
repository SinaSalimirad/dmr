import { Tooltip } from "@base-ui/react/tooltip";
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
import type { WellboreForm } from "./use-wellbore-form";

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
type Props = {
  id: string;
  number: number;
  index: number;
  selected: boolean;
  onSelect: () => void;
  form: WellboreForm;
  onMove: (offset: number) => void;
};

export function SectionRow({
  id,
  number,
  index,
  selected,
  onSelect,
  form,
  onMove,
}: Props) {
  const controls = useDragControls();
  const start = useRef("");
  return (
    <Reorder.Item
      as="tr"
      value={id}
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
        <form.Field name={`sections[${index}].section_type`}>
          {(field) => (
            <Select
              items={sectionTypes}
              value={field.state.value}
              onValueChange={(type) => {
                if (type !== null) {
                  field.handleChange(type);
                  field.handleBlur();
                }
              }}
            >
              <SelectTrigger
                aria-label={`Section type ${number}`}
                aria-invalid={field.state.meta.errors.length > 0}
                title={field.state.meta.errors[0]?.message}
                className="aria-invalid:bg-destructive/10 aria-invalid:ring-2 aria-invalid:ring-inset aria-invalid:ring-destructive w-full min-w-0 rounded-none border-0 px-2 shadow-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-inset data-[size=default]:h-10 data-popup-open:ring-2 data-popup-open:ring-blue-600 data-popup-open:ring-inset"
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
          )}
        </form.Field>
      </TableCell>
      {fields.map(([key, label]) => (
        <TableCell className="p-0" key={key}>
          <form.Field name={`sections[${index}].${key}`}>
            {(field) => {
              const message = field.state.meta.errors[0]?.message;
              const errorId = `error-${id}-${key}`;
              return (
                <>
                  <Tooltip.Root disabled={!message}>
                    <Tooltip.Trigger
                      delay={150}
                      render={
                        <input
                          aria-invalid={!!message}
                          aria-describedby={message ? errorId : undefined}
                          onBlur={field.handleBlur}
                          aria-label={`${label} ${number}`}
                          value={field.state.value ?? ""}
                          placeholder="—"
                          inputMode={
                            key === "grade" ||
                            key.includes("diameter") ||
                            key.endsWith("_size")
                              ? "text"
                              : "decimal"
                          }
                          maxLength={key === "grade" ? 64 : undefined}
                          className="block h-10 w-full min-w-0 bg-transparent px-2 text-center tabular-nums outline-none focus:bg-background focus:ring-2 focus:ring-blue-600 focus:ring-inset aria-invalid:bg-destructive/10 aria-invalid:focus:bg-destructive/10 aria-invalid:ring-2 aria-invalid:ring-inset aria-invalid:ring-destructive"
                          onChange={(event) =>
                            field.handleChange(event.target.value || null)
                          }
                          onFocus={(event) => {
                            start.current = event.currentTarget.value;
                            event.currentTarget.select();
                          }}
                          onKeyDown={(event) => {
                            if (event.nativeEvent.isComposing) return;
                            if (event.key === "Escape")
                              field.handleChange(start.current || null);
                            if (event.key === "Enter" || event.key === "Escape")
                              event.currentTarget.blur();
                          }}
                        />
                      }
                    />
                    {message && (
                      <Tooltip.Portal>
                        <Tooltip.Positioner sideOffset={6} className="z-50">
                          <Tooltip.Popup className="max-w-60 rounded-md bg-destructive px-3 py-2 text-xs text-white shadow-md">
                            {message}
                          </Tooltip.Popup>
                        </Tooltip.Positioner>
                      </Tooltip.Portal>
                    )}
                  </Tooltip.Root>
                  {message && (
                    <span id={errorId} className="sr-only">
                      {message}
                    </span>
                  )}
                </>
              );
            }}
          </form.Field>
        </TableCell>
      ))}
    </Reorder.Item>
  );
}
