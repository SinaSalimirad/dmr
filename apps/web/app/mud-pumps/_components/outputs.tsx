import { Tooltip } from "@base-ui/react/tooltip";
import { toBarrelsPerMinute } from "@dmr/calculations";
import {
  ArrowUpFromLine,
  ChevronDown,
  Gauge,
  Info,
  Timer,
  Waves,
} from "lucide-react";
import Link from "next/link";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fmt } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Preview, Pump } from "../_lib/pumps";

export function Summary({ data }: { data: Preview }) {
  const { routed, report, details } = data;
  const running = routed.filter((p) => p.status === "Running").length;
  const multiple = routed.length > 1;
  const metrics = [
    [
      Gauge,
      "Total flow rate",
      fmt(report?.pumpSystem?.totalFlowRateGpm),
      "gpm",
      "text-primary",
    ],
    [Waves, "Flow per minute", fmt(report?.flowBpm), "bbl/min", "text-success"],
    [
      Timer,
      multiple ? "Running pumps" : "Pump speed",
      multiple
        ? `${running} / ${details.length}`
        : fmt(routed[0]?.value?.spm, 0),
      multiple ? "configured" : "spm",
      "text-planned",
    ],
    [
      ArrowUpFromLine,
      "Bottoms up",
      fmt(report?.bottomsUp?.minutes),
      "min",
      "text-primary",
    ],
  ] as const;
  return (
    <article className={`${card} grid grid-cols-2 gap-y-4 py-5 sm:grid-cols-4`}>
      {metrics.map(([Icon, name, value, unit, color]) => (
        <div
          key={name}
          className="border-border px-[clamp(14px,2vw,38px)] text-subtle not-first:border-l"
        >
          <p className="mb-1 flex items-center gap-2 font-medium">
            <Icon size={17} className={color} />
            {name}
          </p>
          <strong className="mr-1 text-xl font-semibold tracking-tight text-foreground sm:text-[26px]">
            {value}
          </strong>{" "}
          {unit}
        </div>
      ))}
    </article>
  );
}

export function Diagnostics({ data }: { data: Preview }) {
  const { report, routed, valid } = data;
  const issues = report?.issues.filter(
    (i) => !["pumps", "pits", "innerDiameter", "passage"].includes(i.field),
  );
  return (
    <>
      {!valid && (
        <span className="text-destructive">
          Check the highlighted pump inputs before saving.
        </span>
      )}
      {!routed.length ? (
        <span>No pump is connected to the circulation loop.</span>
      ) : routed.some((p) => p.status === "Missing SPM") ? (
        <span>Enter SPM for all routed pumps.</span>
      ) : report?.pumpSystem?.totalFlowRateGpm === 0 ? (
        <span>No flow</span>
      ) : null}
      {issues?.map((issue) => {
        const [path, name] = /^sections|geometry|bore/i.test(issue.field)
          ? ["wellbore", "Wellbore"]
          : /^bha/i.test(issue.field)
            ? ["bha", "BHA"]
            : ["drill-string", "Drill String"];
        return (
          <span key={issue.field + issue.message}>
            {issue.message}{" "}
            <Link href={`/${path}`} className="font-medium text-primary">
              Open {name} ↗
            </Link>
          </span>
        );
      })}
    </>
  );
}

export function Calculation({ pump: p }: { pump: Pump }) {
  const { physical: v, output: o } = p;
  const lines = [
    [
      "Liner diameter",
      fmt(v?.liner_diameter),
      "in",
      "Internal diameter of the pump liner.",
    ],
    [
      "Stroke length",
      fmt(v?.stroke_length),
      "in",
      "Distance travelled between piston limits.",
    ],
    [
      "Theoretical displacement",
      fmt(o?.theoreticalGallonsPerStroke, 4),
      "gal/stk",
      "Volume swept by all three pistons per cycle at full efficiency.",
    ],
    [
      "Volumetric efficiency",
      fmt(v?.efficiency_percent),
      "%",
      "Delivered volume as a percentage of theoretical displacement.",
    ],
    [
      "Actual displacement",
      fmt(o?.actualGallonsPerStroke, 4),
      "gal/stk",
      "Displacement corrected for volumetric efficiency.",
    ],
    [
      "Pump speed",
      fmt(v?.spm, 0),
      "spm",
      "Strokes per minute. Zero confirms a stopped pump.",
    ],
    [
      "Pump flow rate",
      fmt(o?.flowRateGpm),
      "gpm",
      "Actual displacement multiplied by speed, independent of routing.",
    ],
  ];
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Flow calculation</h2>
        <span className="max-w-[55%] truncate text-subtle">{p.name}</span>
      </header>
      <Tooltip.Provider>
        <dl className="px-5">
          {lines.map(([label, value, unit, hint]) => (
            <div
              key={label}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-3 last:rounded-lg last:border-0 last:bg-actual-surface last:px-3 last:text-base last:font-semibold last:text-primary"
            >
              <dt className="flex items-center gap-1.5">
                {label}
                <Tooltip.Root>
                  <Tooltip.Trigger aria-label={label} className="text-subtle">
                    <Info size={13} />
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Positioner sideOffset={6}>
                      <Tooltip.Popup className="max-w-64 rounded-md bg-foreground p-3 text-xs text-background">
                        {hint}
                      </Tooltip.Popup>
                    </Tooltip.Positioner>
                  </Tooltip.Portal>
                </Tooltip.Root>
              </dt>
              <dd className="font-medium">
                {value} <span className="text-xs text-subtle">{unit}</span>
              </dd>
            </div>
          ))}
        </dl>
      </Tooltip.Provider>
      {!p.row.routed && (
        <p className="px-5 pt-3 text-subtle">
          This pump is excluded from circulation totals.
        </p>
      )}
      <details className="p-5 text-xs text-subtle">
        <summary className="cursor-pointer font-medium text-primary">
          Calculation breakdown
        </summary>
        <p className="mt-2">
          Theoretical displacement × volumetric efficiency gives{" "}
          {fmt(o?.actualBarrelsPerStroke, 6)} bbl/stk. At {fmt(v?.spm, 0)} spm
          this pump delivers{" "}
          {fmt(toBarrelsPerMinute(o?.flowRateGpm ?? null), 4)} bbl/min.
        </p>
      </details>
    </article>
  );
}
export function Performance({ data }: { data: Preview }) {
  const { details, report, strokes } = data;
  return (
    <details className={`${card} group`}>
      <summary className={`${header} ${title} cursor-pointer list-none`}>
        Pump performance
        <ChevronDown size={16} className="group-open:rotate-180" />
      </summary>
      <Table className="text-center text-[13px] [&_td]:h-11 [&_th]:text-center [&_th]:text-xs">
        <TableHeader className="bg-workspace">
          <TableRow>
            {[
              "Pump model",
              "Liner (in)",
              "Stroke (in)",
              "Efficiency (%)",
              "Theoretical gal/stk",
              "Actual gal/stk",
              "Actual bbl/stk",
              "Flow (gpm)",
              "Flow (bbl/min)",
              "Bottoms up strokes",
            ].map((label) => (
              <TableHead key={label}>{label}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {details.map(({ row, name, physical: v, output: o }) => (
            <TableRow key={row.id}>
              <TableCell className="text-left">
                {name}
                {!row.routed && (
                  <span className="ml-2 text-subtle">· Off loop</span>
                )}
              </TableCell>
              <TableCell>{fmt(v?.liner_diameter)}</TableCell>
              <TableCell>{fmt(v?.stroke_length)}</TableCell>
              <TableCell>{fmt(v?.efficiency_percent)}</TableCell>
              <TableCell>{fmt(o?.theoreticalGallonsPerStroke, 4)}</TableCell>
              <TableCell>{fmt(o?.actualGallonsPerStroke, 4)}</TableCell>
              <TableCell>{fmt(o?.actualBarrelsPerStroke, 6)}</TableCell>
              <TableCell>{fmt(o?.flowRateGpm)}</TableCell>
              <TableCell>
                {fmt(toBarrelsPerMinute(o?.flowRateGpm ?? null), 4)}
              </TableCell>
              <TableCell>{fmt(strokes.get(row.id))}</TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={7} className="text-left">
              Routed total
            </TableCell>
            <TableCell>{fmt(report?.pumpSystem?.totalFlowRateGpm)}</TableCell>
            <TableCell>{fmt(report?.flowBpm)}</TableCell>
            <TableCell>{fmt(report?.totalStrokes)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </details>
  );
}
