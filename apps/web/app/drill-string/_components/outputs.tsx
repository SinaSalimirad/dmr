import { Cylinder, Droplets, Layers, Ruler } from "lucide-react";
import Link from "next/link";
import { MetricSummary } from "@/components/common/engineering";
import { fmt, md } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import { display, type IntervalRow, measures } from "../_lib/intervals";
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
    <section className="border-t border-border bg-workspace/40">
      <header className={header}>
        <h2 className="font-semibold">String composition</h2>
        <span className="text-xs text-subtle">
          Submerged · {feet(length)} ft
        </span>
      </header>
      <div className="space-y-3 px-5 pb-4">
        {length != null && length > 0 && (
          <div aria-hidden className="flex h-2 overflow-hidden rounded-full">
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
          <p className="text-xs text-subtle">
            Full drill pipe length = Bit MD − configured BHA length, minimum 0
            ft · {md(bit)} − {feet(string.totalBhaLengthFt)}{" "}
            {bit !== null && bit < string.totalBhaLengthFt ? "→" : "="}{" "}
            {feet(string.remainingDrillPipeLengthFt)} ft
          </p>
        )}
      </div>
    </section>
  );
}
export function Details({ item }: { item?: IntervalRow }) {
  const pipe = item?.kind === "drill_pipe";
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Selected interval details</h2>
        {item && !pipe && (
          <Link className="text-primary" href="/bha">
            View BHA ↗
          </Link>
        )}
      </header>
      {item ? (
        <div className="px-5 pb-4">
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <strong className="wrap-anywhere">{item.name}</strong>
            <span className="rounded-md bg-workspace px-2 py-1 text-xs text-subtle">
              {pipe
                ? "Uniform drill pipe"
                : item.parentId
                  ? "Component · Detailed"
                  : item.children
                    ? "BHA tool · Detailed"
                    : "BHA tool · Simple"}
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {measures.map(([key, label, unit]) => (
              <div key={key}>
                <dt className="text-xs text-subtle">{label}</dt>
                <dd className="mt-1 font-semibold wrap-anywhere">
                  {display(item[key], unit)}{" "}
                  {typeof item[key] === "number" && (
                    <span className="font-normal text-subtle">{unit}</span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p className="px-5 pb-4 text-subtle">
          Select a row or a string element in the schematic to inspect its
          submerged interval.
        </p>
      )}
    </article>
  );
}

export function Diagnostics({ data }: { data: Preview }) {
  const { report, bit, td, string, operating } = data;
  const issues =
    report?.issues.filter(
      ({ field, code }) =>
        code === "geometry_gap" ||
        code === "ambiguous_geometry" ||
        code === "insufficient_clearance" ||
        [
          "sections",
          "geometry",
          "bha",
          "drillPipe",
          "bitDepth",
          "totalDepth",
          "surfaceReturnMD",
          "innerDiameter",
          "outerDiameter",
          "boreDiameter",
          "passage",
          "hole",
          "totalBha",
          "totalInternal",
          "totalSteel",
          "totalClosed",
          "totalAnnular",
        ].some((prefix) => field.startsWith(prefix)),
    ) ?? [];
  const evaluated =
    data.change &&
    string &&
    td !== null &&
    bit !== null &&
    operating &&
    bit > operating.surface_return_md &&
    report?.holeTD != null &&
    report.totalAnnularVolumeBbl != null;
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Geometry diagnostics</h2>
        <Link href="/wellbore" className="text-primary">
          Wellbore ↗
        </Link>
      </header>
      <div className="space-y-2 px-5 pb-4 text-subtle" aria-live="polite">
        {!data.change && (
          <p className="text-destructive">
            Correct the highlighted fields before saving.
          </p>
        )}
        {issues.map(({ field, message, code }) => (
          <p key={field + message}>
            {code === "missing_input" && field === "bitDepth"
              ? "Enter bit MD to evaluate the submerged string."
              : code === "missing_input" && field === "totalDepth"
                ? "Enter total MD to check wellbore coverage."
                : message}
          </p>
        ))}
        {!issues.length &&
          data.change &&
          (evaluated ? (
            <p className="text-success">No geometry issues reported.</p>
          ) : (
            <p>
              Geometry has not been fully evaluated. Check the return depth, bit
              MD and total MD.
            </p>
          ))}
      </div>
      <footer className="border-t border-border px-5 py-3">
        <Link href="/hydraulics" className="text-primary">
          View hydraulics ↗
        </Link>
      </footer>
    </article>
  );
}
