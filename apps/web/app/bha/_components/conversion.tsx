import { type BhaDraft, validateBha } from "@dmr/calculations";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/ui/dialog";
import { field } from "../../mud-pits/_components/styles";
import { dimensions, simplified, toolName } from "../_lib/assembly";

export function Conversion({
  row,
  apply,
  close,
}: {
  row: BhaDraft;
  apply: (row: BhaDraft) => void;
  close: () => void;
}) {
  const [{ draft, uniform }] = useState(() => simplified(row));
  const [next, set] = useState(draft);
  const { value, errors } = validateBha(next);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <DialogContent
        data-theme="engineering"
        className="bg-background text-foreground"
      >
        <DialogTitle>Simplify {toolName(row.tool_type)}?</DialogTitle>
        <DialogDescription>
          This removes all component details.{" "}
          {uniform
            ? "The combined length and common diameters are shown below."
            : "Diameters vary or geometry is incomplete. Enter replacement geometry. Calculated results may change."}{" "}
          Leave ID blank only if unknown.
        </DialogDescription>
        {dimensions.map((c) => (
          <label key={c.id}>
            {c.label} ({c.unit})
            <input
              className={field}
              value={next[c.id] ?? ""}
              onChange={(event) =>
                set({ ...next, [c.id]: event.target.value || null })
              }
            />
            <span className="text-destructive">{errors[c.id]}</span>
          </label>
        ))}
        <DialogFooter>
          <Button variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button
            disabled={!value}
            onClick={() => {
              if (value) {
                apply(value);
                close();
              }
            }}
          >
            Remove components and simplify
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
