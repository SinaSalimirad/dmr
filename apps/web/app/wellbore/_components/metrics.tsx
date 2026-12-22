import type { Section } from "@dmr/validations/wellbore";
import { ArrowDownToLine, Drill, GlassWater, Info, Layers } from "lucide-react";
import { label } from "@/components/common/data-grid/grid";
import { cn } from "@/lib/utils";
import { comparison, fmt, numberOf, type preview } from "../_lib/model";
import { card, cardHeader, cardTitle } from "./styles";
export function Summary({ data }: { data: ReturnType<typeof preview> }) {
  const metrics = [
    [ArrowDownToLine, "Total depth", fmt(data.td), "ft"],
    [Drill, "Bit depth", fmt(data.bit), "ft"],
    [Layers, "Casing shoe", fmt(data.shoe), "ft"],
    [
      GlassWater,
      "Hole volume to TD",
      data.volume?.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }) ?? "—",
      "bbl",
    ],
  ] as const;
  return (
    <article
      className={cn(card, "grid grid-cols-2 gap-y-4 py-5 sm:grid-cols-4")}
    >
      {metrics.map(([Icon, name, value, unit]) => (
        <div
          key={name}
          className="border-border px-[clamp(14px,2vw,38px)] text-subtle not-first:border-l"
        >
          <p className="mb-[5px] flex items-center gap-2 font-medium">
            <Icon
              size={17}
              className={unit === "bbl" ? "text-success" : "text-primary"}
            />
            {name}
          </p>
          <strong className="mr-1 text-xl font-semibold tracking-[-0.03em] text-foreground min-[601px]:text-[26px]">
            {value}
          </strong>{" "}
          {unit}
        </div>
      ))}
    </article>
  );
}
export function Comparison({ row }: { row?: Section }) {
  const actual = row ? numberOf(row, "bottom_md") : null;
  const plan = row ? numberOf(row, "section_td") : null;
  const max = Math.max(actual ?? 0, plan ?? 0);
  return (
    <article className={card}>
      <header className={cardHeader}>
        <h3 className={cardTitle}>Selected section</h3>
        <p className="text-subtle">Bottom depth</p>
      </header>
      {row ? (
        <div className="px-5 pb-5 space-y-4">
          <div className="flex justify-between items-center gap-2">
            <strong>{label(row.section_type)}</strong>
            <span className="bg-muted px-3 py-1 rounded-full text-xs">
              {comparison(actual, plan)}
            </span>
          </div>
          {(
            [
              ["Actual", actual, "bg-primary"],
              ["Planned", plan, "bg-planned"],
            ] as const
          ).map(([name, value, color]) => (
            <div key={name} className="flex gap-4 items-center">
              <span className="w-14">{name}</span>
              <div className="flex-1 rounded-full bg-muted">
                <div
                  className={cn("h-2 rounded-full", color)}
                  style={{
                    width: `${max && value ? (100 * value) / max : 0}%`,
                  }}
                />
              </div>
              <b className="min-w-20 text-right">
                {fmt(value)} {value !== null && "ft"}
              </b>
            </div>
          ))}
          <p className="border-t border-border text-subtle pt-4 flex gap-2 items-center">
            <Info size={16} />
            {row.section_type === "open_hole"
              ? "Actual hole diameter"
              : "Casing ID"}{" "}
            is used for annular volume.
          </p>
        </div>
      ) : (
        <p className="px-5 pb-5 text-subtle">
          Select a section to compare bottom depths.
        </p>
      )}
    </article>
  );
}
