import { Cylinder, Droplets, Layers, Ruler } from "lucide-react";
import Link from "next/link";
import { MetricSummary } from "@/components/common/engineering";
import { fmt, md } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Preview } from "../_lib/operating";

const metrics = [
  ["remainingDrillPipeLengthFt", "Drill pipe length", "ft", Ruler],
  ["totalInternalVolumeBbl", "Internal volume", "bbl", Droplets],
  ["totalSteelDisplacementBbl", "Steel displacement", "bbl", Layers],
  ["totalClosedDisplacementBbl", "Closed displacement", "bbl", Cylinder],
] as const;
const feet = (n: number | null | undefined) => fmt(n, 4, 0);
export function Summary({ data }: { data: Preview }) {
  const reference = data.operating?.surface_return_md;
  return (
    <MetricSummary
      items={metrics.map(([key, name, unit, Icon]) => [
        Icon,
        name,
        unit === "ft"
          ? fmt(data.string?.[key], 4, 0)
          : fmt(data.string?.[key], 6),
        unit,
      ])}
    >
      {" "}
      {!!reference && (
        <p className="border-t border-border px-5 py-3 text-subtle">
          Pipe length starts at MD 0. Volumes and intervals start at return MD{" "}
          {md(reference)} ft.
        </p>
      )}
      {data.string?.partiallyInserted && (
        <p
          className="border-t border-border px-5 py-3 font-medium"
          aria-live="polite"
        >
          Partial insertion · The BHA extends above the return reference. Only{" "}
          {feet(data.bha)} of {feet(data.string.totalBhaLengthFt)} ft
          contributes to submerged volumes.{" "}
          <Link className="text-primary" href="/bha">
            Review BHA ↗
          </Link>
        </p>
      )}
    </MetricSummary>
  );
}
export function Composition({ data }: { data: Preview }) {
  const { pipe, bha, length, string, bit } = data;
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>String composition</h2>
        <span className="text-xs text-subtle">
          Submerged · {feet(length)} ft
        </span>
      </header>
      <div className="space-y-3 px-5 pb-4">
        {length != null && length > 0 && (
          <div aria-hidden className="flex h-3 overflow-hidden rounded-full">
            <div className="bg-primary" style={{ flex: pipe / length }} />
            <div className="bg-success" style={{ flex: bha / length }} />
          </div>
        )}
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-primary" />
            Drill pipe <b>{feet(string ? pipe : null)} ft</b>
          </span>
          <span className="flex items-center gap-2">
            <span className="size-2 rounded-full bg-success" />
            BHA <b>{feet(string ? bha : null)} ft</b>
          </span>
          <Link className="ml-auto text-primary" href="/bha">
            Edit BHA ↗
          </Link>
        </div>
        {string && (
          <p className="border-t border-border pt-3 text-xs text-subtle">
            Full drill pipe length = Bit MD − configured BHA length, minimum 0
            ft · {md(bit)} − {feet(string.totalBhaLengthFt)}{" "}
            {bit !== null && bit < string.totalBhaLengthFt ? "→" : "="}{" "}
            {feet(string.remainingDrillPipeLengthFt)} ft
          </p>
        )}
      </div>
    </article>
  );
}
export function Details({ data }: { data: Preview }) {
  const r = data.report;
  const outputs = [
    ["Configured BHA", feet(data.string?.totalBhaLengthFt), "ft"],
    [
      "Circulating interval",
      data.bit !== null && data.operating
        ? md(data.bit - data.operating.surface_return_md)
        : "—",
      "ft",
    ],
    ["Below bit", md(data.below), "ft"],
    ["Flow", fmt(r?.pumpSystem?.totalFlowRateGpm), "gpm"],
    ["Annulus", fmt(r?.totalAnnularVolumeBbl), "bbl"],
    ["Active on loop", fmt(r?.pits?.loop), "bbl"],
    ["Down time", fmt(r?.down.minutes), "min"],
    ["Bottoms Up", fmt(r?.bottomsUp?.minutes), "min"],
    ["DMR volume", fmt(r?.tct.volume), "bbl"],
    ["TCT", fmt(r?.tct.minutes), "min"],
  ];
  return (
    <>
      <article className={card}>
        <header className={header}>
          <h2 className={title}>Engineering details</h2>
          <div className="flex flex-wrap gap-4 text-primary">
            <Link href="/mud-pits">Mud Pits ↗</Link>
            <Link href="/mud-pumps">Mud Pumps ↗</Link>
            <Link href="/hydraulics">View Hydraulics ↗</Link>
          </div>
        </header>
        <dl className="grid grid-cols-2 gap-4 px-5 pb-4 sm:grid-cols-3 lg:grid-cols-5">
          {outputs.map(([name, value, unit]) => (
            <div key={name}>
              <dt className="text-xs text-subtle">{name}</dt>
              <dd className="mt-1 font-semibold">
                {value} <span className="font-normal text-subtle">{unit}</span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-border px-5 py-3 text-xs text-subtle">
          Steady loop estimate · TCT = active turnover + down time + Bottoms Up.
          Reserve and below-bit volumes excluded.
        </p>
      </article>
      <article className={card}>
        <header className={header}>
          <h2 className={title}>Geometry diagnostics</h2>
          <Link href="/wellbore" className="text-primary">
            View Wellbore ↗
          </Link>
        </header>
        <div className="space-y-2 px-5 pb-4 text-subtle" aria-live="polite">
          {!data.change && (
            <p className="text-destructive">
              Correct the highlighted fields before saving.
            </p>
          )}
          {r?.issues.map((i) => (
            <p key={i.field + i.message}>{i.message}</p>
          ))}
          {data.change && r && !r.issues.length && (
            <p className="text-success">No calculation issues reported.</p>
          )}
        </div>
      </article>
    </>
  );
}
