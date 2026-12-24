import { Tooltip } from "@base-ui/react/tooltip";
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { type Column, destination, label } from "./grid";

export function focusCell(row: string, col = 0) {
  const target = document.getElementById(`cell-${row}-${col}`);
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
// Follow visible rows across nested component groups,
// skipping the add-component controls and keeping dimensions in the same column.
function navigationTarget(
  cell: HTMLTableCellElement | null,
  step: number,
  col: number,
  key: string,
) {
  const table =
    cell?.closest("table[data-slot=table]") ?? cell?.closest("table");
  const row = cell?.closest("tr");
  if (!table || !row || !cell) return;
  if (!step) return row.querySelector<HTMLElement>(`[data-col="${col}"]`);
  const rows = Array.from(table.querySelectorAll("tr"));
  for (let i = rows.indexOf(row) + step; i >= 0 && i < rows.length; i += step) {
    const next = rows[i];
    if (next.closest("[inert]")) continue;
    const fields = next.querySelectorAll<HTMLElement>(":scope > [data-col]");
    if (!fields.length) continue;
    if (key === "Tab") return fields[step > 0 ? 0 : fields.length - 1];
    const aligned = next.cells[cell.cellIndex];
    if (aligned?.hasAttribute("data-col")) return aligned;
  }
}

export function EditableCell<T extends { id: string }>({
  row,
  className,
  column,
  index,
  rowNumber,
  col,
  width,
  disableEnterNavigation = false,
  display,
  control,
  copyValue,
  error,
  editing,
  activate,
  preview,
  change,
  paste,
}: {
  row: T;
  className?: string;
  column: Column<T>;
  index: number;
  rowNumber?: string;
  col: number;
  width: number;
  disableEnterNavigation?: boolean;
  display: ReactNode;
  copyValue?: string;
  control?: (
    open: boolean,
    setOpen: (v: boolean) => void,
    search: string,
  ) => ReactNode;
  error?: string;
  editing: RefObject<boolean>;
  activate?: () => void;
  preview?: (value: string | undefined) => void;
  change: (value: string | null) => void;
  paste: (text: string) => boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const cell = useRef<HTMLTableCellElement>(null);
  const raw = String(row[column.id] ?? "");
  const disabled = column.disabled?.(row);
  const name = `${column.label}, row ${rowNumber ?? index + 1}`;
  const focusInput = useCallback(
    (node: HTMLInputElement | null) => {
      if (!node) return;
      node.focus();
      if (draft === raw) node.select();
      else node.setSelectionRange(node.value.length, node.value.length);
    },
    [draft, raw],
  );
  function begin(value: string) {
    if (disabled) return;
    editing.current = true;
    setDraft(value);
    preview?.(value);
  }
  function finish(value?: string) {
    if (!editing.current) return;
    editing.current = false;
    setDraft(null);
    preview?.(undefined);
    if (value !== undefined && value !== raw) change(value.trim() || null);
  }
  function cancel() {
    finish();
    cell.current?.focus();
  }
  const errorId = error ? `error-${row.id}-${column.id}` : undefined;
  const editor = {
    "aria-invalid": !!error,
    "aria-describedby": errorId,
    "aria-label": name,
    defaultValue: draft ?? raw,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      preview?.(e.currentTarget.value),
    onBlur: (e: React.FocusEvent<HTMLInputElement>) =>
      finish(e.currentTarget.value),
  };
  const target = (
    <td
      ref={cell}
      className={cn(
        "relative cursor-default text-center focus-within:z-1",
        className,
        error
          ? "bg-destructive/10 outline-2 -outline-offset-2 outline-destructive"
          : "focus-within:bg-background focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-primary focus-within:after:pointer-events-none focus-within:after:absolute focus-within:after:right-0 focus-within:after:bottom-0 focus-within:after:size-1.5 focus-within:after:bg-primary",
      )}
      id={`cell-${row.id}-${col}`}
      data-col={col}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: Spreadsheet cells receive keyboard navigation and clipboard events.
      tabIndex={0}
      aria-label={name}
      aria-invalid={!!error}
      aria-disabled={!!disabled}
      aria-describedby={errorId}
      onFocus={activate}
      onDoubleClick={column.options || control ? undefined : () => begin(raw)}
      onCopy={(e) => {
        if (draft === null && !open) {
          e.preventDefault();
          e.clipboardData.setData(
            "text/plain",
            copyValue ?? (disabled ? "" : raw),
          );
        }
      }}
      onPaste={(e) => {
        if (open) return;
        const text = e.clipboardData.getData("text/plain");
        if (draft === null || /[\t\n]/.test(text)) {
          e.preventDefault();
          if (paste(text) && draft !== null) cancel();
        }
      }}
      onKeyDownCapture={(e) => {
        if (
          open ||
          !(e.target instanceof Node && e.currentTarget.contains(e.target))
        )
          return;
        if (
          (column.options || control) &&
          !disabled &&
          (e.key === " " ||
            e.key === "F2" ||
            (e.altKey && e.key === "ArrowDown"))
        ) {
          e.preventDefault();
          e.stopPropagation();
          setSearch("");
          setOpen(true);
          return;
        }
        if (e.ctrlKey || e.metaKey || e.altKey || e.nativeEvent.isComposing)
          return;
        const key = e.key;
        if (disableEnterNavigation && key === "Enter") return;
        if (draft !== null) {
          if (key === "Escape") {
            e.preventDefault();
            cancel();
            return;
          }
          if (key !== "Tab" && key !== "Enter") return;
        }
        const next = destination(key, e.shiftKey, index, col, width);
        if (next) {
          const target = navigationTarget(
            cell.current,
            next[0] - index,
            next[1],
            key,
          );
          if (target) {
            e.preventDefault();
            if (draft !== null && e.target instanceof HTMLInputElement)
              finish(e.target.value);
            if (column.options || control) e.stopPropagation();
            target.focus();
          } else if (key !== "Tab") {
            e.preventDefault();
            cell.current?.focus();
          }
          return;
        }
        if (disabled) return;
        if (key === "Delete" && !column.required) {
          e.preventDefault();
          change(null);
        } else if (key === "F2" || key.length === 1) {
          e.preventDefault();
          if (control) {
            e.stopPropagation();
            setSearch(key);
            setOpen(true);
          } else if (column.options && key.length === 1 && key !== " ") {
            const option = column.options.find((v) =>
              v.startsWith(key.toLowerCase()),
            );
            if (option && option !== raw) change(option);
            e.stopPropagation();
          } else begin(key === "F2" || column.options ? raw : key);
        }
      }}
    >
      {control && !disabled ? (
        control(
          open,
          (v) => {
            setOpen(v);
            if (!v) setSearch("");
          },
          search,
        )
      ) : column.options && !disabled ? (
        <Select
          value={raw}
          open={open}
          onOpenChange={setOpen}
          onValueChange={(value) => {
            if (value !== null && value !== raw) change(value);
          }}
        >
          <SelectTrigger
            tabIndex={-1}
            aria-label={name}
            aria-describedby={errorId}
            className="absolute inset-0 w-full rounded-none border-0 px-2 text-[13px] shadow-none focus-visible:ring-0 data-[size=default]:h-full"
          >
            <SelectValue>{display}</SelectValue>
          </SelectTrigger>
          <SelectContent
            align="start"
            alignItemWithTrigger={false}
            className="bg-background text-foreground"
          >
            {column.options.map((v) => (
              <SelectItem
                key={v}
                value={v}
                className="data-highlighted:bg-muted"
              >
                {label(v)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : draft !== null ? (
        <input
          className="w-full bg-transparent p-0.75 text-inherit [text-align:inherit] outline-none"
          {...editor}
          ref={focusInput}
        />
      ) : (
        <span className="block truncate">
          {disabled && copyValue === undefined ? "—" : display}
        </span>
      )}
      {error && (
        <span className="sr-only" id={errorId}>
          {error}
        </span>
      )}
    </td>
  );
  return (
    <Tooltip.Root disabled={!error}>
      <Tooltip.Trigger delay={150} render={target} />
      {error && (
        <Tooltip.Portal>
          <Tooltip.Positioner sideOffset={6} className="z-50">
            <Tooltip.Popup className="max-w-60 rounded-md bg-destructive px-3 py-2 text-xs text-white shadow-md">
              {error}
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      )}
    </Tooltip.Root>
  );
}
