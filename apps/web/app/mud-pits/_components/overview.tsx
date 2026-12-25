import { Container, Layers, RefreshCw, Waves } from "lucide-react";

import { MetricSummary } from "@/components/common/engineering";

import { cn } from "@/lib/utils";
import type { evaluate } from "../_lib/readings";
import { fmt } from "../_lib/readings";
import { card, header, title } from "./styles";

type Results = ReturnType<typeof evaluate>;
export function Summary({ inventory }: Results) {
  return (
    <MetricSummary
      items={[
        [Waves, "Active volume", fmt(inventory?.active), "bbl"],
        [RefreshCw, "On loop", fmt(inventory?.loop), "bbl"],
        [Layers, "Reserve volume", fmt(inventory?.reserve), "bbl"],
        [Container, "Free capacity", fmt(inventory?.free), "bbl"],
      ]}
    />
  );
}
export function Inventory({ inventory: i }: Pick<Results, "inventory">) {
  const slices = [
    ["Active", i?.active, "text-success"],
    ["Reserve", i?.reserve, "text-planned"],
    ["Not mud", i?.other, "text-subtle"],
    ["Free capacity", i?.free, "text-border"],
  ] as const;
  const capacity = i?.capacity;
  return (
    <article className={card}>
      <header className={header}>
        <h3 className={title}>Surface inventory</h3>
        <span className="text-subtle">{fmt(capacity)} bbl total capacity</span>
      </header>
      <div className="space-y-4 px-5 pb-4">
        <div
          className="flex h-3 overflow-hidden rounded-sm bg-muted"
          role="img"
          aria-label={
            i?.used == null
              ? "Capacity used unknown"
              : `${fmt(i.used, 1)}% of capacity used`
          }
        >
          {capacity &&
            i?.occupied != null &&
            slices.map(([name, value, color]) => (
              <span
                key={name}
                className={cn("bg-current", color)}
                style={{ flexGrow: value ?? 0 }}
              />
            ))}
        </div>
        <dl className="space-y-2 text-xs">
          {slices.map(([name, value, color]) => (
            <div key={name} className="flex justify-between gap-4">
              <dt className="flex items-center gap-2">
                <span
                  className={cn("size-2.5 rounded-full bg-current", color)}
                />
                {name}
              </dt>
              <dd className="font-medium">{fmt(value)} bbl</dd>
            </div>
          ))}
          <div className="flex justify-between border-t pt-3 font-semibold">
            <dt>Occupied</dt>
            <dd>{fmt(i?.occupied)} bbl</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
