import { Tooltip } from "@base-ui/react/tooltip";
import {
  ChevronRight,
  Cylinder,
  Drill,
  Gauge,
  Layers3,
  TriangleAlert,
  Waves,
} from "lucide-react";
import Link from "next/link";
import { card, cardHeader, cardTitle } from "@/app/wellbore/_components/styles";
import { StatusBadge } from "@/components/common/engineering";
import type { Inputs } from "@/lib/report-readiness";

const icons = {
  "/wellbore": Layers3,
  "/bha": Drill,
  "/drill-string": Cylinder,
  "/mud-pumps": Gauge,
  "/mud-pits": Waves,
};
const colors = {
  Ready: "bg-success/10 text-teal-700 dark:text-success",
  Incomplete: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  "Needs attention": "bg-destructive/10 text-destructive",
  "Not configured": "bg-muted text-subtle",
  "Not applicable": "bg-muted text-subtle",
};
export function ReportInputs({
  inputs,
  unavailable,
}: {
  inputs: Inputs;
  unavailable: boolean;
}) {
  const required = inputs.filter((i) => i.status !== "Not applicable");
  const ready = required.filter((i) => i.status === "Ready").length;
  return (
    <article className={card}>
      <header className={cardHeader}>
        <h2 className={cardTitle}>Report inputs</h2>
        <span
          className={
            ready === required.length
              ? "font-medium text-success"
              : "text-subtle"
          }
        >
          {ready} of {required.length} ready
        </span>
      </header>
      <Tooltip.Provider>
        {inputs.map(({ name, href, summary, status, reason }) => {
          const Icon = icons[href];
          const offline = unavailable && href !== "/mud-pits";
          const hint = offline ? "Retry loading Hydraulics." : reason;
          return (
            <Tooltip.Root key={href}>
              <Tooltip.Trigger
                render={<Link href={href} />}
                className="group flex items-center gap-2 border-t border-border px-3 py-2 hover:bg-workspace focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:gap-3 sm:px-[18px]"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/7 text-primary max-[420px]:size-6">
                  <Icon size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{name}</span>
                  <span className="block text-xs text-subtle">
                    {offline ? "Inputs unavailable" : summary}
                  </span>
                </span>
                <StatusBadge
                  className={colors[offline ? "Incomplete" : status]}
                >
                  {offline ? "Incomplete" : status}
                </StatusBadge>
                <ChevronRight
                  className="shrink-0 text-subtle group-hover:text-primary print:hidden"
                  size={16}
                />
                {hint && <span className="sr-only">{hint}</span>}
              </Tooltip.Trigger>
              {hint && (
                <Tooltip.Portal>
                  <Tooltip.Positioner sideOffset={4}>
                    <Tooltip.Popup className="max-w-64 rounded-md bg-foreground p-3 text-xs text-background">
                      {hint}
                    </Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              )}
            </Tooltip.Root>
          );
        })}
      </Tooltip.Provider>
    </article>
  );
}
export function Diagnostics({
  inputs,
  initialized,
}: {
  inputs: Inputs;
  initialized: boolean;
}) {
  const issues = inputs.filter(
    (i) => i.reason && (initialized || i.href === "/mud-pits"),
  );
  if (!issues.length) return null;
  return (
    <section className={`${card} space-y-2 border-amber-500/40 p-4`}>
      <h2 className="flex items-center gap-2 font-semibold">
        <TriangleAlert size={16} className="text-amber-600" />
        Needs attention
      </h2>
      {issues.map((i) => (
        <div key={i.href} className="flex flex-wrap justify-between gap-2">
          <span>{i.reason}</span>
          <Link className="font-medium text-primary print:hidden" href={i.href}>
            Open {i.name} ↗
          </Link>
        </div>
      ))}
    </section>
  );
}
