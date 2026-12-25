import { type MudChange, mudChange } from "@dmr/validations/mud";
import { useForm, useStore } from "@tanstack/react-form";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { MudData } from "../_hooks/use-mud-pits";
import { decimal, type Panel, types } from "../_lib/readings";
import { field } from "./styles";
export function ConfigurationButtons({
  kind,
  item,
  disabled,
  show,
}: {
  kind: "pit" | "system";
  item?: { id: string; name: string } | null;
  disabled: boolean;
  show: (panel: Panel) => void;
}) {
  const label = item
    ? `${kind === "pit" ? "physical pit" : "system"} · ${item.name}`
    : "selected configuration";
  return (
    <>
      <Button
        size="icon-sm"
        variant="ghost"
        title={`Delete ${label}`}
        aria-label={`Delete ${label}`}
        disabled={disabled || !item}
        onClick={() => item && show({ kind, id: item.id, remove: true })}
      >
        <Trash2 />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        title={`Edit ${label}`}
        aria-label={`Edit ${label}`}
        disabled={disabled || !item}
        onClick={() => item && show({ kind, id: item.id })}
      >
        <Pencil />
      </Button>
    </>
  );
}
export function Management({
  panel,
  data,
  busy,
  show,
  save,
  error,
}: {
  panel: Panel;
  data: MudData;
  busy: boolean;
  show: (v: Panel | null) => void;
  save: (v: MudChange) => void;
  error?: string;
}) {
  const [problem, setProblem] = useState("");
  const pit = panel.kind === "pit";
  const { id, remove } = panel;
  const tank = data.pits.find((p) => p.id === id);
  const system = data.systems.find((s) => s.id === id);
  const parent =
    panel.kind === "pit"
      ? data.systems.find((s) => s.id === panel.systemId)
      : undefined;
  const item = pit ? tank : system;
  const noun = pit ? "pit" : "system";
  const title = `${remove ? "Delete" : id ? "Edit" : "Add"} ${noun}`;
  const form = useForm({
    defaultValues: {
      name: item?.name ?? "",
      capacity: String(tank?.capacity ?? ""),
      type: String(system?.type ?? ""),
    },
    onSubmit: ({ value }) => {
      if (busy) return;
      if (remove && id) {
        save({ action: pit ? "removePit" : "removeSystem", id });
        return;
      }

      const name = value.name.trim();
      if (!name) return setProblem("Enter a name.");
      if (
        (pit ? data.pits : data.systems).some(
          (p) => p.id !== id && p.name === name,
        )
      )
        return setProblem("This name already exists.");
      const parsed = mudChange.safeParse(
        pit
          ? {
              action: "pit",
              id,
              name,
              capacity: decimal(value.capacity),
            }
          : { action: "system", id, name, type: value.type },
      );
      if (!parsed.success)
        return setProblem(
          pit
            ? "Enter a positive capacity below 1,000,000 bbl with up to 4 decimals."
            : "Check the system name and type.",
        );
      setProblem("");
      save(parsed.data);
    },
  });
  const values = useStore(form.store, (state) => state.values);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) show(null);
      }}
    >
      <DialogContent
        data-theme="engineering"
        className={cn(
          "max-h-[90vh] overflow-auto bg-background text-foreground",
          pit ? "sm:max-w-[510px]" : "sm:max-w-[720px]",
        )}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {remove
              ? `Delete ${item?.name}? Historical records cannot be deleted here.`
              : pit && !id
                ? `Save the physical tank for this well and add it to the ${data.date} draft under ${parent?.name ?? "Unassigned / Other"}. Use Save readings to persist the daily entry.`
                : pit
                  ? "Configure the physical tank for this well."
                  : "Manage drilling fluid systems for the current well."}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            form.handleSubmit();
          }}
        >
          {!remove && (
            <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
              <label className="space-y-2 font-medium">
                {pit ? "Pit" : "System"} name
                <input
                  className={field}
                  required
                  maxLength={128}
                  name="name"
                  value={values.name}
                  onChange={(e) => form.setFieldValue("name", e.target.value)}
                />
              </label>
              {pit ? (
                <label className="space-y-2 font-medium">
                  Capacity (bbl)
                  <input
                    className={field}
                    name="capacity"
                    required
                    inputMode="decimal"
                    value={values.capacity}
                    onChange={(e) =>
                      form.setFieldValue("capacity", e.target.value)
                    }
                  />
                </label>
              ) : (
                <label className="space-y-2 font-medium">
                  System type
                  <select
                    className={field}
                    name="type"
                    required
                    value={values.type}
                    onChange={(e) => form.setFieldValue("type", e.target.value)}
                  >
                    <option value="">Choose type</option>
                    {Object.entries(types).map(([v, t]) => (
                      <option key={v} value={v}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </fieldset>
          )}
          {id && !remove && (
            <p className="text-xs text-subtle">
              {pit
                ? "Changes to pit configuration do not modify previously saved daily readings."
                : "Saved readings retain their original system name and type."}
            </p>
          )}
          {(problem || error) && (
            <p role="alert" className="text-destructive">
              {problem || error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              disabled={busy}
              variant="outline"
              onClick={() => show(null)}
            >
              Cancel
            </Button>
            <Button
              disabled={busy}
              type="submit"
              variant={remove ? "destructive" : "default"}
            >
              {busy ? "Saving…" : remove ? `Delete ${noun}` : `Save ${noun}`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
