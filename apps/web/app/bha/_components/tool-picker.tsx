import { Combobox } from "@base-ui/react/combobox";
import { type ToolType, toolTypes } from "@dmr/calculations";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { field } from "../../mud-pits/_components/styles";
import { toolName } from "../_lib/assembly";
export function ToolPicker({
  value,
  change,
  open,
  setOpen,
  search,
}: {
  value: ToolType;
  change: (v: ToolType) => void;
  open: boolean;
  setOpen: (v: boolean) => void;
  search: string;
}) {
  const [query, setQuery] = useState<string | null>(null);
  return (
    <Combobox.Root
      items={toolTypes}
      value={value}
      itemToStringLabel={toolName}
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        setQuery(null);
      }}
      inputValue={query ?? search}
      onInputValueChange={setQuery}
      onValueChange={(v) => {
        if (v && v !== value) change(v);
      }}
    >
      <Combobox.Trigger
        tabIndex={-1}
        aria-label={toolName(value)}
        title={toolName(value)}
        className="absolute inset-0 flex w-full items-center justify-between gap-1 px-2 outline-none"
      >
        <span className="truncate">{toolName(value)}</span>
        <ChevronDown size={14} className="shrink-0 text-subtle" />
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner sideOffset={4} align="start" className="z-50">
          <Combobox.Popup
            data-theme="engineering"
            className="w-60 rounded-lg border border-border bg-background p-2 text-sm text-foreground shadow-md"
          >
            <Combobox.Input
              aria-label="Search tools"
              placeholder="Search tools…"
              className={field}
            />
            <Combobox.Empty>No matching tools</Combobox.Empty>
            <Combobox.List className="max-h-52 overflow-auto">
              {(t: ToolType) => (
                <Combobox.Item
                  key={t}
                  value={t}
                  className="cursor-pointer rounded p-2 data-highlighted:bg-actual-surface data-selected:text-primary"
                >
                  {toolName(t)}
                </Combobox.Item>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
