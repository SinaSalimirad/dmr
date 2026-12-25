"use client";

import Link from "next/link";
import { workspace } from "@/components/common/engineering-styles";
import { Button } from "@/components/ui/button";
import type { MudData } from "../_hooks/use-mud-pits";
import { useMudReadings } from "../_hooks/use-mud-readings";
import { Details } from "./details";
import { Management } from "./management";
import { Inventory, Summary } from "./overview";
import { ReadingsTable } from "./readings-table";
import { Tanks } from "./schematic";
export function MudPitsEditor({ data: latest }: { data: MudData }) {
  const e = useMudReadings(latest);
  const {
    data,
    rows,
    result,
    notice,
    dirty,
    discard,
    manage,
    panel,
    mutation,
    conflict,
    busy,
  } = e;
  const fresh = !dirty && !data.rows.length && rows.length > 0;
  const errors = fresh
    ? 0
    : result.details.reduce(
        (total, d) => total + Object.keys(d.errors).length,
        0,
      );
  const error = mutation.error?.message;
  return (
    <section aria-label="Mud pits and systems" className={workspace}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">
            Mud pits &amp; systems
          </h1>
          <p className="text-subtle">
            Manage drilling fluid systems, assigned pits, and daily surface
            inventory.
          </p>
        </div>
        <span className="text-subtle">{data.well}</span>
      </header>
      <Summary {...result} />
      {(fresh || notice || error || conflict) && (
        <div
          className="flex flex-wrap items-center gap-3 text-xs text-subtle"
          aria-live="polite"
        >
          {fresh && (
            <p className="text-subtle">
              No readings saved for this date. Enter 0 for empty pits and
              confirm routing for active pits.
            </p>
          )}
          {!panel && (
            <output className={error || conflict ? "text-destructive" : ""}>
              {error || (conflict ? "A newer version is available." : notice)}
            </output>
          )}
          {conflict && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                if (!dirty || confirm("Discard local readings and reload?")) {
                  discard();
                  window.location.reload();
                }
              }}
            >
              Reload latest
            </Button>
          )}
        </div>
      )}
      <div
        inert={busy}
        className="grid min-w-0 grid-cols-1 items-start gap-5 min-[1300px]:grid-cols-[minmax(0,1fr)_minmax(325px,28%)]"
      >
        <div className="grid min-w-0 grid-cols-1 gap-5 [&_[data-slot=table-container]]:scrollbar-none">
          <ReadingsTable e={e} errors={errors} />
          <Details e={e} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Tanks e={e} />
          <Inventory inventory={result.inventory} />
        </div>
      </div>
      <Link
        className="justify-self-end font-medium text-primary"
        href="/hydraulics"
      >
        View Hydraulics ↗
      </Link>
      {panel && (
        <Management
          key={JSON.stringify(panel)}
          panel={panel}
          data={data}
          busy={busy}
          show={manage}
          save={mutation.mutate}
          error={error}
        />
      )}
    </section>
  );
}
