import { toBarrelsPerMinute } from "@dmr/calculations";
import { Activity, Cable, ChevronDown, Gauge, Waves } from "lucide-react";
import Link from "next/link";
import { MetricSummary } from "@/components/common/engineering";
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
import { Badge } from "./pump-table";

export function Summary({ data }: { data: Preview }) {
  const { routed, report, details } = data;
  const running = routed.filter((p) => p.status === "Running").length;

  const metrics = [
    [Gauge, "Total loop flow", fmt(data.total), "gpm", "text-primary"],
    [Waves, "Flow per minute", fmt(report?.flowBpm), "bbl/min", "text-success"],
    [
      Activity,
      "Running on loop",
      String(running),
      "",
      "text-success",
      "Connected pumps with a valid positive speed.",
    ],
    [
      Cable,
      "Connected pumps",
      `${routed.length} / ${details.length}`,
      "",
      "text-planned",
      "Connected pumps out of all configured pumps, including stopped pumps.",
    ],
  ] as const;
  return <MetricSummary items={metrics} />;
}

export function Diagnostics({ data }: { data: Preview }) {
  const { report, routed, valid, total } = data;
  const missing = routed.filter((p) => p.status === "Missing SPM");
  const upstream =
    report?.issues.filter((i) =>
      /^(sections|bha|drillPipe|surfaceReturnMD|bitDepth|totalDepth|geometry|boreDiameter)/.test(
        i.field,
      ),
    ) ?? [];
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Diagnostics</h2>
      </header>
      <div className="space-y-2 px-5 pb-4 text-subtle" aria-live="polite">
        {!valid && (
          <p className="text-destructive">
            Correct the highlighted pump inputs before saving.
          </p>
        )}
        {!routed.length ? (
          <p>Connect a pump to calculate loop flow.</p>
        ) : missing.length ? (
          <p>
            Enter SPM for {missing.map((p) => p.name).join(", ")}. Use 0 for a
            stopped pump.
          </p>
        ) : total === 0 ? (
          <p>
            All connected pumps are stopped. Set a positive speed to deliver
            flow.
          </p>
        ) : total === null ? (
          <p>Check connected pump inputs to calculate loop flow.</p>
        ) : (
          valid && <p className="text-success">No pump issues reported.</p>
        )}
        {!!upstream.length && (
          <details>
            <summary className="cursor-pointer">
              Hydraulics prerequisites ({upstream.length})
            </summary>
            {upstream.map((issue) => {
              const [path, name] = /^sections|geometry|bore/i.test(issue.field)
                ? ["wellbore", "Wellbore"]
                : issue.field.startsWith("bha")
                  ? ["bha", "BHA"]
                  : ["drill-string", "Drill String"];
              return (
                <p className="mt-2" key={issue.field + issue.message}>
                  {issue.message}{" "}
                  <Link className="text-primary" href={`/${path}`}>
                    Open {name} ↗
                  </Link>
                </p>
              );
            })}
          </details>
        )}
      </div>
    </article>
  );
}

export function Details({ pump }: { pump?: Pump }) {
  const v = pump?.physical;
  const o = pump?.output;
  const groups = [
    [
      "Configuration",
      [
        ["Liner diameter", fmt(v?.liner_diameter), "in"],
        ["Stroke length", fmt(v?.stroke_length), "in"],
        ["Efficiency", fmt(v?.efficiency_percent), "%"],
        ["Pump speed", fmt(v?.spm, 0), "spm"],
        ["Routing", pump?.row.routed ? "On loop" : "Off loop", ""],
      ],
    ],
    [
      "Displacement and flow",
      [
        ["Theoretical", fmt(o?.theoreticalGallonsPerStroke, 4), "gal/stk"],
        ["Actual", fmt(o?.actualGallonsPerStroke, 4), "gal/stk"],
        ["Actual", fmt(o?.actualBarrelsPerStroke, 6), "bbl/stk"],
        [
          "Flow per minute",
          fmt(toBarrelsPerMinute(o?.flowRateGpm ?? null), 4),
          "bbl/min",
        ],
      ],
    ],
  ] as const;
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Selected pump details</h2>
        {pump && <Badge status={pump.status} />}
      </header>
      {!pump ? (
        <p className="px-5 pb-5 text-subtle">
          Add or select a pump to see its configuration and output.
        </p>
      ) : (
        <>
          <div className="mx-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-actual-surface px-4 py-3">
            <div className="min-w-0">
              <h3 className="font-semibold wrap-anywhere">{pump.name}</h3>
              <p className="text-xs text-subtle">Single-acting triplex</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-subtle">Individual flow</p>
              <strong className="text-xl text-primary">
                {fmt(o?.flowRateGpm)}
              </strong>{" "}
              gpm
            </div>
          </div>
          <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 sm:gap-6">
            {groups.map(([name, lines]) => (
              <section key={name}>
                <h3 className="mb-2 font-semibold">{name}</h3>
                <dl className="space-y-1.5 text-xs">
                  {lines.map(([label, value, unit]) => (
                    <div
                      key={label + unit}
                      className="flex flex-wrap justify-between gap-1"
                    >
                      <dt className="text-subtle">{label}</dt>
                      <dd className="font-medium">
                        {value}{" "}
                        <span className="font-normal text-subtle">{unit}</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
          </div>
          {!pump.row.routed && (
            <p className="px-5 pb-3 text-xs text-subtle">
              Excluded from circulation totals.
            </p>
          )}
          <details className="border-t border-border px-5 py-3 text-xs text-subtle">
            <summary className="cursor-pointer font-medium text-primary">
              Calculation breakdown
            </summary>
            <p className="mt-2">
              Volumetric efficiency adjusts theoretical displacement to actual
              output per stroke. Multiplying actual output by SPM gives
              individual flow, independent of routing.
            </p>
          </details>
        </>
      )}
    </article>
  );
}

export function Performance({ data }: { data: Preview }) {
  const { details, report } = data;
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
            </TableRow>
          ))}
        </TableBody>
        <TableFooter>
          <TableRow>
            <TableCell colSpan={7} className="text-left">
              Routed total
            </TableCell>
            <TableCell>{fmt(data.total)}</TableCell>
            <TableCell>{fmt(report?.flowBpm)}</TableCell>
          </TableRow>
        </TableFooter>
      </Table>
    </details>
  );
}
