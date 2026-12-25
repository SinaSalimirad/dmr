import { mudChange } from "@dmr/validations/mud";
import { useForm, useStore } from "@tanstack/react-form";
import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Editor } from "../_hooks/use-mud-readings";
import { decimal, type Panel } from "../_lib/readings";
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
const cellInput =
  "h-10 w-full min-w-0 bg-transparent px-2 text-[13px] outline-none focus:bg-background focus:outline-2 focus:-outline-offset-2 focus:outline-primary";
export function ConfigurationRow({
  panel,
  e,
  number,
}: {
  panel: Panel;
  e: Editor;
  number: string;
}) {
  const { data, busy, mutation, manage } = e;
  const formId = useId();
  const first = useRef<HTMLInputElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const control = first.current ?? cancel.current;
    control?.focus({ preventScroll: true });
    control?.scrollIntoView({ block: "nearest", inline: "nearest" });
    first.current?.select();
  }, []);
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

  const form = useForm({
    defaultValues: {
      name: item?.name ?? "",
      capacity: String(tank?.capacity ?? ""),
    },
    onSubmit: ({ value }) => {
      if (busy || e.conflict) return;
      if (remove && id) {
        mutation.mutate({ action: pit ? "removePit" : "removeSystem", id });
        return;
      }

      if (!pit) return;
      const name = value.name.trim();
      if (!name) return setProblem("Enter a name.");
      if (data.pits.some((p) => p.id !== id && p.name === name))
        return setProblem("This name already exists.");
      const parsed = mudChange.safeParse({
        action: "pit",
        id,
        name,
        capacity: decimal(value.capacity),
      });
      if (!parsed.success)
        return setProblem(
          "Enter a positive capacity below 1,000,000 bbl with up to 4 decimals.",
        );
      setProblem("");
      mutation.mutate(parsed.data);
    },
  });
  const values = useStore(form.store, (state) => state.values);
  const error = problem || mutation.error?.message;
  const hint = remove
    ? `Delete ${noun} “${item?.name}” from this well? Historical references prevent deletion.`
    : id
      ? "Well configuration only. Saved readings keep their original values."
      : `Saves the tank now. Save readings to record ${parent?.name ?? "Unassigned / Other"} for ${data.date}.`;
  return (
    <tr
      className="bg-actual-surface text-[13px] [&>td]:border-b [&>td]:border-border"
      onKeyDown={(event) => {
        if (event.defaultPrevented || event.nativeEvent.isComposing) return;
        if (event.key === "Escape") {
          event.preventDefault();
          manage(null);
        }
        if (
          (event.ctrlKey || event.metaKey) &&
          event.key.toLowerCase() === "s"
        ) {
          event.preventDefault();
          if (!remove) form.handleSubmit();
        }
      }}
    >
      <td colSpan={3} className="h-12 px-2 text-center text-xs text-primary">
        {number}
      </td>
      {pit && !remove && (
        <>
          <td>
            <input
              ref={first}
              form={formId}
              className={cellInput}
              aria-label="Pit name"
              placeholder="Pit name"
              required
              maxLength={128}
              value={values.name}
              onChange={(event) =>
                form.setFieldValue("name", event.target.value)
              }
            />
          </td>
          <td
            colSpan={2}
            className="border-l px-2 text-center text-xs text-subtle"
          >
            Physical tank
          </td>
          <td className="border-l">
            <input
              form={formId}
              className={`${cellInput} text-center`}
              aria-label="Capacity (bbl)"
              placeholder="Capacity"
              inputMode="decimal"
              required
              value={values.capacity}
              onChange={(event) =>
                form.setFieldValue("capacity", event.target.value)
              }
            />
          </td>
        </>
      )}
      <td colSpan={remove ? 9 : 5} className="border-l px-2 py-1">
        <form
          id={formId}
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            form.handleSubmit();
          }}
        >
          <span
            role={error ? "alert" : undefined}
            className={
              error
                ? "flex-1 text-xs text-destructive wrap-anywhere"
                : "flex-1 text-xs text-subtle wrap-anywhere"
            }
          >
            {error || hint}
          </span>
          <Button
            ref={cancel}
            type="button"
            size="xs"
            variant="ghost"
            disabled={busy}
            onClick={() => manage(null)}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            size="xs"
            variant={remove ? "destructive" : "default"}
            disabled={busy || e.conflict}
          >
            {busy ? "Saving…" : remove ? `Delete ${noun}` : `Save ${noun}`}
          </Button>
        </form>
      </td>
    </tr>
  );
}
