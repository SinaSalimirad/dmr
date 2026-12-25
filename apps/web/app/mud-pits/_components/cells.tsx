import { Tooltip } from "@base-ui/react/tooltip";
import { label } from "@/components/common/data-grid/grid";
import { StatusBadge } from "@/components/common/engineering";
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
  unassigned,
} from "../_lib/readings";
import { tone } from "./styles";

export function Status({ status }: { status: Reading["status"] }) {
  return (
    <StatusBadge
      className={cn(
        tone[status],
        status === "active"
          ? "bg-success/10"
          : status === "reserve"
            ? "bg-planned/10"
            : "bg-muted",
      )}
    >
      {label(status)}
    </StatusBadge>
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
            <span className="text-destructive">Unconfirmed</span>
          ) : (
            <span className="inline-flex items-center gap-1.5">
              <span
                className={cn(
                  "flex h-4 w-7 rounded-full p-0.5",
                  row.in_loop ? "justify-end bg-success" : "bg-subtle",
                )}
              >
                <span className="size-3 rounded-full bg-background" />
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
type SystemOption = System & { current?: System };
export function SystemSelect({
  open,
  setOpen,
  row,
  change,
  options,
}: Control & { options: SystemOption[] }) {
  const selected = options.find((s) => s.id === row.system);
  return (
    <Select
      value={row.system ?? unassigned}
      open={open}
      onOpenChange={setOpen}
      onValueChange={(value) => {
        if (value !== null) change(value === unassigned ? null : value);
      }}
    >
      <SelectTrigger
        aria-label={`Mud system for ${row.name}`}
        tabIndex={-1}
        className="absolute inset-0 w-full rounded-none border-0 px-2 text-[13px] shadow-none focus-visible:ring-0 data-[size=default]:h-full"
      >
        <SelectValue className="min-w-0">
          <span className="truncate">{selected?.name ?? "Unassigned"}</span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent
        align="start"
        alignItemWithTrigger={false}
        className="w-max max-w-80 bg-background text-foreground"
      >
        <SelectItem value={unassigned}>Unassigned / Other</SelectItem>
        {options.map((s) => (
          <SelectItem key={s.id} value={s.id}>
            {s.name} · {types[s.type]}
            {s.current && ` · Now ${s.current.name} (${types[s.current.type]})`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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
        <span className="h-2 w-5 overflow-hidden rounded-full bg-muted">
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
export function routing(row: Reading) {
  return row.in_loop === null
    ? "Unconfirmed"
    : row.in_loop
      ? "On loop"
      : "Off loop";
}
