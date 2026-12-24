import { Popover } from "@base-ui/react/popover";
import { Tooltip } from "@base-ui/react/tooltip";
import { ArrowUpFromLine, Clock3, Gauge, Info, Layers } from "lucide-react";
import Link from "next/link";
import { MetricSummary } from "@/components/common/engineering";
import { card, cardHeader, cardTitle } from "../../wellbore/_components/styles";
import { useIntervalSelection } from "../_hooks/use-interval-selection";
import {
  fmt,
  type Report,
  type Results,
  routedPumps,
  timeline,
} from "../_lib/model";
import { Details } from "./details";
import { Intervals } from "./intervals";
import { HydraulicSchematic } from "./schematic";

const assumptions =
  "Assumes steady, incompressible flow without losses, influx or bypass. Pressure losses, ECD and hole cleaning are outside this estimate.";
export function ResultsView(data: Results) {
  const { report: r, snapshot } = data;
  const { rows, selected, select, selectFromSchematic } =
    useIntervalSelection(data);
  const flow = r.pumpSystem?.totalFlowRateGpm;
  return (
    <>
      <ReportMetrics report={r} />
      <div className="grid items-start gap-5 print:block print:space-y-4 min-[1151px]:grid-cols-[minmax(0,7fr)_minmax(350px,3fr)]">
        <div className="min-w-0 space-y-5">
          <Timeline {...data} />
          <Intervals
            rows={rows}
            selected={selected}
            select={select}
            {...data}
          />
          <Diagnostics report={r} />
          <Details {...data} />
        </div>
        <HydraulicSchematic
          rows={rows}
          snapshot={snapshot}
          flow={flow}
          selected={selected}
          select={selectFromSchematic}
        />
      </div>
    </>
  );
}

export function ReportMetrics({ report: r }: { report: Report | null }) {
  const metrics = [
    [
      Gauge,
      "Flow rate",
      r?.pumpSystem?.totalFlowRateGpm,
      "gpm",
      "text-primary",
      "Combined output of routed pumps.",
    ],
    [
      Layers,
      "Annular volume",
      r?.totalAnnularVolumeBbl,
      "bbl",
      "text-success",
      "Return volume between the bit and surface reference.",
    ],
    [
      ArrowUpFromLine,
      "Bottoms up",
      r?.bottomsUp?.minutes,
      "min",
      "text-success",
      "Travel time from the bit to the return reference.",
    ],
    [
      Clock3,
      "Total circulation",
      r?.tct.minutes,
      "min",
      "text-planned",
      "Down string, annulus return and active pit turnover.",
    ],
  ] as const;
  return (
    <MetricSummary
      items={metrics.map(([icon, name, value, unit, color, hint]) => [
        icon,
        name,
        fmt(value),
        unit,
        color,
        hint,
      ])}
    />
  );
}
export function Timeline({
  report: r,
  snapshot,
  compact = false,
  dependency,
}: {
  report: Report | null;
  snapshot: Results["snapshot"] | null;
  compact?: boolean;
  dependency?: string;
}) {
  const pumps = r && snapshot ? routedPumps({ report: r, snapshot }) : [];
  const stages = timeline(r);
  const noFlow = r?.pumpSystem?.totalFlowRateGpm === 0;
  return (
    <article className={`${card} pb-5`}>
      <header className={cardHeader}>
        <h2 className={`${cardTitle} flex items-center gap-2`}>
          Circulation time
          {!compact && (
            <Popover.Root>
              <Popover.Trigger
                aria-label="Engineering assumptions"
                className="text-subtle print:hidden"
              >
                <Info size={16} />
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Positioner sideOffset={6}>
                  <Popover.Popup className="max-w-xs rounded-lg border bg-background p-3 text-sm text-foreground shadow">
                    {assumptions}
                  </Popover.Popup>
                </Popover.Positioner>
              </Popover.Portal>
            </Popover.Root>
          )}
        </h2>
        <span className="text-xs text-subtle">
          {compact
            ? r?.tct.minutes != null
              ? "Calculated"
              : "Unavailable"
            : pumps.length === 1
              ? `${fmt(pumps[0].spm, 2, 0)} spm`
              : `${pumps.length} routed pumps`}
          {!compact &&
            r?.totalStrokes != null &&
            ` · ${fmt(r.totalStrokes)} strokes to surface`}
        </span>
      </header>
      <div className="px-[18px]">
        <div className="flex items-center justify-between font-medium">
          One circulation{" "}
          <span className="text-base font-semibold">
            {noFlow ? "No flow" : `${fmt(r?.tct.minutes)} min`}
          </span>
        </div>
        {stages[0].percent !== null && (
          <div className="mt-3 flex h-4 overflow-hidden rounded-md" aria-hidden>
            {stages.map((s) => (
              <div
                key={s.name}
                style={{ width: `${s.percent}%`, background: s.color }}
                title={`${s.name} · ${fmt(s.minutes)} min · ${fmt(s.volume)} bbl · ${fmt(s.percent)}% of circulation. ${s.description}`}
              />
            ))}
          </div>
        )}
        <div className="mt-4 flex flex-wrap justify-between gap-3">
          <Tooltip.Provider>
            {stages.map((s) => (
              <Tooltip.Root key={s.name}>
                <Tooltip.Trigger className="flex cursor-help items-center gap-2 text-subtle underline-offset-4 hover:underline">
                  <span
                    className="size-2.5 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.name}{" "}
                  <strong className="font-semibold text-foreground">
                    {fmt(s.minutes)} min
                  </strong>
                </Tooltip.Trigger>
                <Tooltip.Portal>
                  <Tooltip.Positioner sideOffset={6}>
                    <Tooltip.Popup className="max-w-64 rounded-md bg-foreground p-3 text-xs text-background">
                      {s.name} · {fmt(s.minutes)} min · {fmt(s.volume)} bbl ·{" "}
                      {fmt(s.percent)}% of circulation. {s.description}
                    </Tooltip.Popup>
                  </Tooltip.Positioner>
                </Tooltip.Portal>
              </Tooltip.Root>
            ))}
          </Tooltip.Provider>
        </div>
        {compact && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs print:hidden">
            {dependency && <span className="text-subtle">{dependency}</span>}
            <Link
              className="ml-auto font-medium text-primary"
              href="/hydraulics"
            >
              Open Hydraulics ↗
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
function destination(field: string) {
  if (/^pump|flow|strokes/i.test(field)) return ["mud-pumps", "Mud Pumps"];
  if (/^pit|volume|capacity|density/i.test(field))
    return ["mud-pits", "Mud Pits"];
  if (/^bha|totalBha/i.test(field)) return ["bha", "BHA"];
  if (/^section|geometry|bore/i.test(field)) return ["wellbore", "Wellbore"];
  return ["drill-string", "Drill String"];
}
function Diagnostics({ report: r }: { report: Report }) {
  return (
    <>
      {r.belowBit != null && r.belowBit > 0 && (
        <p className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/15 bg-primary/5 px-4 py-3">
          <Info size={16} className="text-primary" />
          Below-bit volume {fmt(r.belowBit)} bbl is excluded from circulation.
          <Link
            className="ml-auto font-medium text-primary"
            href="/drill-string"
          >
            View geometry ↗
          </Link>
        </p>
      )}
      {r.drillString?.partiallyInserted && (
        <p>Partially inserted assembly. Only submerged lengths are included.</p>
      )}
      {!!r.issues.length && (
        <section className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4">
          <h2 className="font-semibold">Incomplete inputs</h2>
          {r.issues.map((i) => {
            const [path, name] = destination(i.field);
            return (
              <div
                key={i.field + i.message}
                className="flex flex-wrap justify-between gap-2"
              >
                <span>{i.message}</span>
                <Link className="text-primary" href={`/${path}`}>
                  Open {name} ↗
                </Link>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
