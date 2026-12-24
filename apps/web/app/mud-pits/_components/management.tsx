import { type MudChange, mudChange } from "@dmr/validations/mud";
import { Ellipsis, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import type { MudData } from "../_hooks/use-mud-pits";
import { decimal, types } from "../_lib/readings";
import { field } from "./styles";
export type Panel =
  | { kind: "pit" | "system"; id?: string; remove?: boolean }
  | { kind: "systems" };
export function Actions({
  kind,
  id,
  name,
  show,
  disabled,
}: {
  kind: "pit" | "system";
  id: string;
  name: string;
  show: (v: Panel) => void;
  disabled?: boolean;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        disabled={disabled}
        aria-label={`Actions for ${name}`}
        className="inline-grid size-8 place-items-center rounded hover:bg-muted disabled:opacity-40"
      >
        <Ellipsis size={17} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => show({ kind, id })}>
          Edit
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onClick={() => show({ kind, id, remove: true })}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
  const assigned = new Map<string, number>();
  if (panel.kind === "systems")
    for (const row of data.rows) {
      const key = row.mud_system_id;
      if (key) assigned.set(key, (assigned.get(key) ?? 0) + 1);
    }
  const list = panel.kind === "systems";
  const pit = panel.kind === "pit";
  const id = panel.kind === "systems" ? undefined : panel.id;
  const remove = panel.kind !== "systems" && panel.remove;
  const tank = data.pits.find((p) => p.id === id);
  const system = data.systems.find((s) => s.id === id);
  const item = pit ? tank : system;
  const noun = pit ? "pit" : "system";
  const title = list
    ? "Mud systems"
    : `${remove ? "Delete" : id ? "Edit" : "Add"} ${noun}`;
  const cancel = () => show(pit || list ? null : { kind: "systems" });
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
              : pit
                ? "Configure the physical tank for this well."
                : "Manage drilling fluid systems for the current well."}
          </DialogDescription>
        </DialogHeader>
        {list ? (
          <div className="min-w-0 space-y-3">
            <Button onClick={() => show({ kind: "system" })}>
              <Plus />
              Add system
            </Button>
            {data.systems.length ? (
              <Table>
                <TableHeader>
                  <TableRow>
                    {["Name", "Type", "Assigned pits", "Actions"].map((t) => (
                      <TableHead key={t}>{t}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.systems.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="max-w-56 truncate" title={s.name}>
                        {s.name}
                      </TableCell>
                      <TableCell>{types[s.type]}</TableCell>
                      <TableCell>{assigned.get(s.id) ?? 0}</TableCell>
                      <TableCell>
                        <Actions
                          kind="system"
                          id={s.id}
                          name={s.name}
                          show={show}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <p>No mud systems yet.</p>
            )}
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              if (remove && id) {
                save({ action: pit ? "removePit" : "removeSystem", id });
                return;
              }
              const form = new FormData(e.currentTarget);
              const name = String(form.get("name") ?? "").trim();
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
                      capacity: decimal(String(form.get("capacity"))),
                    }
                  : { action: "system", id, name, type: form.get("type") },
              );
              if (!parsed.success)
                return setProblem(
                  pit
                    ? "Enter a positive capacity below 1,000,000 bbl with up to 4 decimals."
                    : "Check the system name and type.",
                );
              setProblem("");
              save(parsed.data);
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
                    defaultValue={item?.name}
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
                      defaultValue={tank?.capacity}
                    />
                  </label>
                ) : (
                  <label className="space-y-2 font-medium">
                    System type
                    <select
                      className={field}
                      name="type"
                      defaultValue={system?.type}
                    >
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
                onClick={cancel}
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
        )}
      </DialogContent>
    </Dialog>
  );
}
