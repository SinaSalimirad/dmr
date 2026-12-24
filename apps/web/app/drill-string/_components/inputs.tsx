import { Tooltip } from "@base-ui/react/tooltip";
import { ChevronDown, Info } from "lucide-react";
import { label } from "@/components/common/data-grid/grid";
import { moveVertically } from "@/components/common/data-grid/move-vertically";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt, md } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { OperatingEditor } from "../_hooks/use-operating-editor";

const fields = [
  ["bit_depth", "Bit MD", "ft", "Current measured depth of the drill bit."],
  [
    "total_depth",
    "Total MD",
    "ft",
    "Current total measured depth of the wellbore.",
  ],
  [
    "surface_return_md",
    "Surface return MD",
    "ft",
    "Measured-depth reference where the annular return path ends in this model.",
  ],
  [
    "drill_pipe_od",
    "Drill pipe OD",
    "in",
    "Outside diameter used for displacement and annular geometry calculations.",
  ],
  [
    "drill_pipe_id",
    "Drill pipe ID",
    "in",
    "Inside diameter used for internal volume calculations.",
  ],
  [
    "spp",
    "Standpipe pressure",
    "psi",
    "Measured surface standpipe pressure during circulation.",
  ],
] as const;

export function Inputs({ editor: e }: { editor: OperatingEditor }) {
  const { draft, result } = e;
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Operating inputs</h2>
        {e.dirty && (
          <span className="rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">
            Unsaved preview · Save or discard before syncing
          </span>
        )}
      </header>
      <Tooltip.Provider>
        <fieldset
          disabled={e.busy}
          className="grid min-w-0 gap-x-5 gap-y-4 px-5 pb-5 sm:grid-cols-3"
        >
          {fields.map(([id, name, unit, tip]) => {
            const error = result.errors[id];
            return (
              <div key={id} className="min-w-0">
                <div className="mb-1.5 flex items-center gap-1.5 font-medium">
                  <label htmlFor={id}>{name}</label>
                  <Tooltip.Root>
                    <Tooltip.Trigger
                      aria-label={`${name} information`}
                      className="text-subtle hover:text-primary"
                    >
                      <Info size={14} />
                    </Tooltip.Trigger>
                    <Tooltip.Portal>
                      <Tooltip.Positioner sideOffset={6} className="z-50">
                        <Tooltip.Popup
                          data-theme="engineering"
                          className="max-w-60 rounded-md bg-foreground px-3 py-2 text-xs text-background"
                        >
                          {tip}
                        </Tooltip.Popup>
                      </Tooltip.Positioner>
                    </Tooltip.Portal>
                  </Tooltip.Root>
                </div>
                <div className="flex h-9 items-center rounded-md border border-border px-3 focus-within:ring-2 focus-within:ring-primary/40 has-aria-invalid:border-destructive">
                  <input
                    id={id}
                    className="h-full min-w-0 flex-1 outline-none"
                    autoComplete="off"
                    inputMode={unit === "in" ? "text" : "decimal"}
                    placeholder="—"
                    aria-invalid={!!error}
                    aria-describedby={error ? `${id}-error` : undefined}
                    value={draft.inputs[id] ?? ""}
                    onChange={(event) =>
                      e.edit({
                        ...draft,
                        inputs: { ...draft.inputs, [id]: event.target.value },
                      })
                    }
                  />
                  <span className="pl-2 text-xs text-subtle">{unit}</span>
                </div>
                {error && (
                  <p
                    role="alert"
                    id={`${id}-error`}
                    className="mt-1 text-xs text-destructive"
                  >
                    {error}
                  </p>
                )}
              </div>
            );
          })}
        </fieldset>
      </Tooltip.Provider>
    </article>
  );
}

export function Priorities({ editor: e }: { editor: OperatingEditor }) {
  const { sections } = e.day.snapshot;
  if (!sections.length) return null;
  return (
    <details className={`${card} group`}>
      <summary className={`${header} cursor-pointer list-none`}>
        <span className={title}>Geometry priorities</span>
        <span className="flex items-center gap-2 text-xs text-subtle">
          {e.result.priorities.includes(null)
            ? "Check priorities"
            : `${sections.length} sections`}
          <ChevronDown size={16} className="group-open:rotate-180" />
        </span>
      </summary>
      <p className="px-5 pb-3 text-xs text-subtle">
        Higher priority wins where sections of the same bore kind overlap. The
        default priority is 0.
      </p>
      <Table onKeyDown={moveVertically} className="text-[13px]">
        <TableHeader className="bg-workspace">
          <TableRow>
            {["Section", "MD range (ft)", "Bore (in)", "Priority"].map((h) => (
              <TableHead key={h} className="px-5 text-xs">
                {h}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sections.map((s, i) => (
            <TableRow key={s.id} className="[&>td]:px-5">
              <TableCell>{label(s.section_type)}</TableCell>
              <TableCell>
                {md(s.top_md)}–{md(s.bottom_md)}
              </TableCell>
              <TableCell>{fmt(s.bore_diameter, 4, 0)}</TableCell>
              <TableCell>
                <input
                  aria-label={`Priority for ${label(s.section_type)} ${i + 1}`}
                  disabled={e.busy}
                  aria-invalid={e.result.priorities[i] === null}
                  aria-describedby={
                    e.result.priorities[i] === null
                      ? `priority-error-${s.id}`
                      : undefined
                  }
                  className="h-9 w-24 rounded-md border border-border px-2 outline-primary aria-invalid:border-destructive"
                  value={e.draft.priorities[i]}
                  onChange={(event) =>
                    e.edit({
                      ...e.draft,
                      priorities: e.draft.priorities.map((v, j) =>
                        j === i ? event.target.value : v,
                      ),
                    })
                  }
                />
                {e.result.priorities[i] === null && (
                  <p
                    role="alert"
                    id={`priority-error-${s.id}`}
                    className="text-xs text-destructive"
                  >
                    Use a whole number.
                  </p>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </details>
  );
}
