import { ArrowUpRight, Clock3, Layers, RefreshCw, Waves } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import type { evaluate } from "../_lib/readings";
import { fmt } from "../_lib/readings";
import { card, header, title } from "./styles";

type Results = ReturnType<typeof evaluate>;
export function Summary({ inventory, report }: Results) {
  const items = [
    [Waves, "Active volume", inventory?.active, "bbl", "text-success"],
    [Layers, "Reserve volume", inventory?.reserve, "bbl", "text-planned"],
    [RefreshCw, "On loop", inventory?.loop, "bbl", "text-primary"],
    [Clock3, "Total circulation", report?.tct.minutes, "min", "text-primary"],
  ] as const;
  return (
    <article
      className={cn(card, "grid grid-cols-2 gap-y-4 py-5 sm:grid-cols-4")}
    >
      {items.map(([Icon, name, value, unit, color]) => (
        <div
          key={name}
          className="border-border px-[clamp(14px,2vw,38px)] text-subtle not-first:border-l"
        >
          <p className="mb-1 flex items-center gap-2 font-medium">
            <Icon size={17} className={color} />
            {name}
          </p>
          <strong className="mr-1 text-xl font-semibold tracking-tight text-foreground sm:text-[26px]">
            {fmt(value)}
          </strong>{" "}
          {unit}
        </div>
      ))}
    </article>
  );
}
export function Inventory({ inventory: i }: Pick<Results, "inventory">) {
  const slices = [
    ["Active", i?.active, "text-success"],
    ["Reserve", i?.reserve, "text-planned"],
    ["Not mud", i?.other, "text-slate-400"],
    ["Free space", i?.free, "text-[#e7edf5] dark:text-slate-600"],
  ] as const;
  const capacity = i?.capacity;
  return (
    <article className={card}>
      <header className={header}>
        <h3 className={title}>Surface inventory</h3>
        <span className="text-subtle">{fmt(capacity)} bbl total capacity</span>
      </header>
      <div className="flex flex-wrap items-center justify-evenly gap-6 px-6 pb-6">
        <div className="relative size-44">
          <svg
            viewBox="0 0 120 120"
            className="size-full -rotate-90 fill-none stroke-current stroke-[13]"
          >
            <title>Surface inventory by volume</title>
            <circle cx="60" cy="60" r="51" className="text-muted" />
            {capacity &&
              i?.occupied != null &&
              slices.map(([name, value, color], index) => {
                if (!value) return null;
                const before = slices
                  .slice(0, index)
                  .reduce((sum, s) => sum + (s[1] ?? 0), 0);
                return (
                  <circle
                    key={name}
                    cx="60"
                    cy="60"
                    r="51"
                    pathLength={capacity}
                    strokeDasharray={`${value} ${capacity}`}
                    strokeDashoffset={-before}
                    className={color}
                  />
                );
              })}
          </svg>
          <div className="absolute inset-0 grid place-content-center text-center">
            <strong className="text-2xl font-semibold">
              {i?.used == null ? "—" : `${fmt(i.used, 1)}%`}
            </strong>
            <span className="text-xs text-subtle">Capacity used</span>
          </div>
        </div>
        <dl className="w-full max-w-80 min-w-48 flex-1 space-y-4">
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
        </dl>
      </div>
    </article>
  );
}
export function Loop({
  inventory,
  report,
  details,
  loading,
  failed,
}: Results & { loading: boolean; failed: boolean }) {
  const lines = [
    ["Active volume on loop", inventory?.loop],
    ["Internal string volume", report?.drillString?.totalInternalVolumeBbl],
    ["Annular volume", report?.totalAnnularVolumeBbl],
    ["Circulating volume", report?.tct.volume],
  ] as const;
  const reason = loading
    ? "Loading hydraulic inputs…"
    : failed
      ? "Could not load hydraulic inputs."
      : !report
        ? "Initialize hydraulics for this report date."
        : report.pumpSystem?.totalFlowRateGpm === 0
          ? "Total circulation time needs positive flow."
          : report.tct.minutes === null
            ? report.issues.find((i) => i.field !== "pits")?.message
            : null;
  return (
    <article className={card}>
      <header className={header}>
        <h3 className={title}>Circulation loop</h3>
        <span className="text-subtle">Reserve excluded</span>
      </header>
      <dl className="px-3">
        {lines.map(([name, value], i) => (
          <div
            key={name}
            className={cn(
              "flex justify-between gap-3 px-2 py-2",
              i === 3 &&
                "mt-1 rounded-md bg-actual-surface py-3 font-semibold text-primary",
            )}
          >
            <dt>{name}</dt>
            <dd>
              {value == null
                ? "—"
                : `${value.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} bbl`}
            </dd>
          </div>
        ))}
      </dl>
      <footer className="flex flex-wrap items-center justify-between gap-2 px-5 py-4 text-xs text-subtle">
        <div>
          {details.some((d) => d.errors.in_loop) ? (
            <p>
              Confirm active pit routing for loop volume and circulation time.
            </p>
          ) : (
            inventory?.loop == null && (
              <p>Enter connected pit volumes to calculate circulation.</p>
            )
          )}
          {reason && <p>{reason}</p>}
        </div>
        <Link
          className="flex items-center gap-1 font-medium text-primary"
          href="/hydraulics"
        >
          Hydraulics <ArrowUpRight size={14} />
        </Link>
      </footer>
    </article>
  );
}
