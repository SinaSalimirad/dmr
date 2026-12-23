import { Combobox } from "@base-ui/react/combobox";
import { Tooltip } from "@base-ui/react/tooltip";
import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { label } from "@/components/common/data-grid/grid";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  fmt,
  type inspect,
  type Reading,
  type System,
  types,
} from "../_lib/readings";
import { field, tone } from "./styles";

export function Status({ status }: { status: Reading["status"] }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        tone[status],
        status === "active"
          ? "bg-success/10"
          : status === "reserve"
            ? "bg-planned/10"
            : "bg-slate-400/10",
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {label(status)}
    </span>
  );
}

type Control = {
  open: boolean;
  setOpen: (v: boolean) => void;
  row: Reading;
  change: (v: string | null) => void;
};
export function Routing({ row, open, setOpen, change }: Control) {
  const value = row.in_loop === null ? "unknown" : String(row.in_loop);
  return (
    <Select
      value={value}
      open={open}
      onOpenChange={setOpen}
      onValueChange={(v) => change(v === "unknown" ? null : v)}
    >
      <SelectTrigger
        aria-label={`Routing for ${row.name}`}
        tabIndex={-1}
        className="absolute inset-0 w-full justify-center rounded-none border-none px-1 text-xs shadow-none focus-visible:ring-0 data-[size=default]:h-full"
      >
        <SelectValue className="justify-center">
          {row.in_loop === null ? (
            <span className="text-amber-700 dark:text-amber-300">
              Unconfirmed
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "flex h-4 w-7 rounded-full p-0.5",
                  row.in_loop ? "justify-end bg-success" : "bg-slate-400",
                )}
              >
                <span className="size-3 rounded-full bg-white" />
              </span>
              {row.in_loop ? "On" : "Off"}
            </span>
          )}
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        alignItemWithTrigger={false}
        className="bg-background text-foreground"
      >
        <SelectItem value="true">On loop</SelectItem>
        <SelectItem value="false">Off loop</SelectItem>
        <SelectItem value="unknown">Unconfirmed</SelectItem>
      </SelectContent>
    </Select>
  );
}
export function SystemPicker({
  open,
  setOpen,
  row,
  change,
  options,
  create,
  search,
}: Control & { options: System[]; create?: () => void; search: string }) {
  const selection = options.find((s) => s.id === row.system) ?? null;
  const [query, setQuery] = useState<string | null>(null);
  return (
    <Combobox.Root
      items={options}
      value={selection}
      itemToStringLabel={(s) => s.name}
      isItemEqualToValue={(a, b) => a.id === b.id}
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        setQuery(null);
      }}
      inputValue={query ?? search}
      onInputValueChange={setQuery}
      onValueChange={(s) => change(s?.id ?? null)}
    >
      <Combobox.Trigger
        tabIndex={-1}
        aria-label={`Mud system for ${row.name}`}
        className="absolute inset-0 flex w-full items-center justify-between gap-1 px-3 outline-none"
      >
        <span className="truncate">{selection?.name ?? "—"}</span>
        <ChevronDown size={14} className="shrink-0 text-subtle" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} align="start" className="z-50">
          <Combobox.Popup
            data-theme="engineering"
            className="w-60 rounded-lg border border-border bg-background p-2 text-sm text-foreground shadow-md"
          >
            <Combobox.Input
              aria-label="Search mud systems"
              placeholder="Search systems…"
              className={field}
            />
            <Combobox.Empty className="text-subtle">
              No matching systems
            </Combobox.Empty>
            <Combobox.List className="max-h-44 overflow-auto">
              {(s: System) => (
                <Combobox.Item
                  key={s.id}
                  value={s}
                  className="cursor-pointer rounded p-2 data-highlighted:bg-actual-surface data-selected:text-primary"
                >
                  <div className="truncate">{s.name}</div>
                  <div className="text-xs text-subtle">{types[s.type]}</div>
                </Combobox.Item>
              )}
            </Combobox.List>
            <div className="flex justify-between border-t border-border pt-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  change(null);
                  setOpen(false);
                }}
              >
                Clear
              </button>
              {create && (
                <button
                  type="button"
                  className="flex items-center gap-1 text-primary"
                  onClick={() => {
                    setOpen(false);
                    create();
                  }}
                >
                  <Plus size={14} />
                  Create mud system
                </button>
              )}
            </div>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
export function Fill({
  row,
  level,
}: {
  row: Reading;
  level: ReturnType<typeof inspect>["level"];
}) {
  if (!level) return "—";
  const detail = `${row.volume} of ${fmt(row.capacity, 4)} bbl · ${fmt(level.free, 4)} bbl available · ${fmt(level.fill)}% full`;
  return (
    <Tooltip.Root>
      <Tooltip.Trigger
        aria-label={detail}
        className="mx-auto flex items-center gap-2 text-primary"
      >
        <span className="h-2 w-24 overflow-hidden rounded-full bg-muted">
          <span
            className={cn(
              "block h-full rounded-full bg-current",
              tone[row.status],
            )}
            style={{ width: `${level.fill}%` }}
          />
        </span>
        <span className="w-11 text-right">{fmt(level.fill, 1)}%</span>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Positioner className="z-50" sideOffset={6}>
          <Tooltip.Popup className="rounded-md bg-foreground px-3 py-2 text-xs text-background">
            {detail}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
