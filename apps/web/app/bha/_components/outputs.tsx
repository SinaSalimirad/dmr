import { Cylinder, Droplets, Layers, Ruler } from "lucide-react";
import { MetricSummary } from "@/components/common/engineering";
import { fmt, md } from "../../hydraulics/_lib/model";
import { card, header, title } from "../../mud-pits/_components/styles";
import type { Editor } from "../_hooks/use-bha-editor";
import { type Preview, toolName } from "../_lib/assembly";

const metrics = [
  ["length", "Assembly length", "ft", Ruler],
  ["internalVolumeBbl", "Internal volume", "bbl", Droplets],
  ["steelDisplacementBbl", "Steel displacement", "bbl", Layers],
  ["closedDisplacementBbl", "Closed displacement", "bbl", Cylinder],
] as const;
export function Summary({ data }: { data: Preview }) {
  const assembly = data.bha.length ? data.assembly : null;
  return (
    <MetricSummary
      items={metrics.map(([key, name, unit, Icon]) => [
        Icon,
        name,
        unit === "ft" ? fmt(assembly?.[key], 4, 0) : fmt(assembly?.[key], 2),
        unit,
      ])}
    >
      {" "}
      {data.submerged && (
        <p className="border-t border-border px-5 py-3">
          Part of the configured assembly is above the return reference.
          Submerged only ·{" "}
          {metrics
            .map(([k, name, u]) => `${name} ${fmt(data.submerged?.[k])} ${u}`)
            .join(" · ")}
        </p>
      )}
    </MetricSummary>
  );
}
export function Details({ e }: { e: Editor }) {
  const { assembly, report, tools } = e.result;
  const parts = assembly?.intervals.filter(
    (p) =>
      p.toolId === e.tool?.id && (!e.part || p.component?.id === e.part.id),
  );
  const item = e.part ? parts?.[0] : tools[e.index]?.geometry;
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>
          {e.tool ? toolName(e.tool.tool_type) : "Tool"} details{" "}
          {e.part && `· ${e.part.name}`}
        </h2>
        <span className="text-xs text-subtle">
          {e.dirty || e.day.initialSnapshot
            ? "Unsaved preview"
            : "Daily snapshot"}
        </span>
      </header>
      {e.tool && (
        <dl className="grid grid-cols-2 gap-4 px-5 pb-4 sm:grid-cols-4">
          {metrics.map(([key, name, unit]) => (
            <div key={key}>
              <dt className="text-xs text-subtle">
                {key === "length" ? "Length" : name}
              </dt>
              <dd className="font-semibold">
                {fmt(
                  item?.[key],
                  key === "length" ? 4 : 2,
                  key === "length" ? 0 : 2,
                )}{" "}
                {unit}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className="space-y-2 border-t border-border px-5 py-3 text-xs text-subtle">
        {parts?.length ? (
          <p>
            {assembly?.top == null ? "Relative length" : "MD"}{" "}
            {md(parts[0].topMD)}–{md(parts.at(-1)?.bottomMD)} ft · Full string
            annular volume {fmt(report?.totalAnnularVolumeBbl)} bbl · Down time{" "}
            {fmt(report?.down.minutes)} min
          </p>
        ) : null}
        {e.visibleErrors.map(
          (errors, i) =>
            Object.keys(errors).length > 0 && (
              <p key={e.rows[i].id} className="text-destructive">
                Tool {i + 1} · {[...new Set(Object.values(errors))].join(" ")}
              </p>
            ),
        )}
        {report?.issues.map((issue) => (
          <p key={issue.field + issue.message}>{issue.message}</p>
        ))}
        <p>Blank ID means unknown. Zero ID indicates no internal passage.</p>
      </div>
    </article>
  );
}
