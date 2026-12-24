import { Tooltip } from "@base-ui/react/tooltip";
import { Cylinder, Gauge, Info, Ruler } from "lucide-react";
import { cn } from "@/lib/utils";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { OperatingEditor } from "../_hooks/use-operating-editor";

import { Composition } from "./outputs";

const groups = [
  {
    name: "Operating depths",
    Icon: Ruler,
    fields: [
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
    ],
  },
  {
    name: "Drill pipe geometry",
    Icon: Cylinder,
    fields: [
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
    ],
  },
  {
    name: "Operating pressure",
    Icon: Gauge,
    fields: [
      [
        "spp",
        "Standpipe pressure",
        "psi",
        "Measured surface standpipe pressure during circulation.",
      ],
    ],
  },
] as const;

export function Inputs({ editor: e }: { editor: OperatingEditor }) {
  const { result } = e;
  return (
    <article className={cn(card, "@container")}>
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
          className="grid min-w-0 gap-4 px-5 pb-4 @min-[840px]:grid-cols-[3fr_2fr_168px] @min-[840px]:gap-0 @min-[840px]:divide-x @min-[840px]:divide-border"
        >
          {groups.map(({ name, Icon, fields }) => (
            <section
              key={name}
              className="min-w-0 @min-[840px]:px-3 @min-[840px]:first:pl-0 @min-[840px]:last:pr-0"
            >
              <h3 className="mb-3 flex items-center gap-2 font-semibold">
                <Icon size={15} className="text-primary" />
                {name}
              </h3>
              <div
                className={cn(
                  "grid gap-3 text-xs",
                  fields.length === 3 &&
                    "@min-[500px]:grid-cols-[1fr_1fr_1.2fr]",
                  fields.length === 2 && "@min-[360px]:grid-cols-2",
                )}
              >
                {fields.map((field) => (
                  <OperatingField key={field[0]} spec={field} editor={e} />
                ))}
              </div>
            </section>
          ))}
        </fieldset>
      </Tooltip.Provider>
      <Composition data={result} />
    </article>
  );
}

function OperatingField({
  spec,
  editor: e,
}: {
  spec: (typeof groups)[number]["fields"][number];
  editor: OperatingEditor;
}) {
  const [id, name, unit, tip] = spec;
  const { form, result } = e;
  const error = result.errors[id];
  return (
    <form.Field name={`inputs.${id}`}>
      {(field) => (
        <div className="min-w-0">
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
              className="h-full min-w-0 flex-1 text-[13px] outline-none"
              autoComplete="off"
              inputMode={unit === "in" ? "text" : "decimal"}
              placeholder="—"
              aria-invalid={!!error}
              aria-describedby={error ? `${id}-error` : undefined}
              value={field.state.value ?? ""}
              onBlur={field.handleBlur}
              onChange={(event) => {
                e.edit();
                field.handleChange(event.target.value);
              }}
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
      )}
    </form.Field>
  );
}
