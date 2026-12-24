import { Focus } from "lucide-react";

import { ToolBody } from "@/components/common/hydraulics/tool-body";
import { Button } from "@/components/ui/button";
import { md, type Snapshot } from "../../hydraulics/_lib/model";
import { Schematic } from "../../wellbore/_components/schematic";
import type { Preview } from "../_lib/operating";

export function StringSchematic({
  data,
  sections,
  focus,
  setFocus,
  active,
  select,
}: {
  data: Preview;
  focus: boolean;
  setFocus: (value: boolean) => void;
  sections: Snapshot["sections"];
  active?: string;
  select: (id: string) => void;
}) {
  const { bit, td, rows, below, operating, string } = data;
  const first = rows.find((r) => r.kind === "bha");
  const reference = operating?.surface_return_md;
  const range =
    focus && first && bit !== null
      ? {
          min: first.topMD,
          max: bit,
          relative: false,
          topLabel: string?.partiallyInserted ? "Submerged BHA" : undefined,
        }
      : undefined;
  const visible = range ? rows.filter((r) => r.kind === "bha") : rows;
  const marks: { id: string; md: number; title: string; detail?: string }[] =
    visible.map((r) => ({
      id: r.id,
      md: r.topMD,
      title: r.name
        .replace("Heavy weight drill pipe", "HWDP")
        .replace(/^.* · /, ""),
    }));
  if (reference != null)
    marks.push({ id: "return", md: reference, title: "Return MD" });
  if (
    string &&
    bit !== null &&
    string.totalBhaLengthFt > 0 &&
    bit >= string.totalBhaLengthFt
  )
    marks.push({
      id: "bha-top",
      md: bit - string.totalBhaLengthFt,
      title: "Top of BHA",
    });
  if (!range && below && bit !== null)
    marks.push({
      id: "below",
      md: bit + below / 2,
      title: "Below bit",
      detail: `${md(below)} ft long`,
    });
  return (
    <div className="min-w-0 space-y-3">
      <Schematic
        title="String schematic"
        data={{ geometry: sections, bit, td }}
        active={active}
        select={(id) => {
          select(id);
          requestAnimationFrame(() =>
            document.getElementById(`interval-${id}`)?.focus(),
          );
        }}
        overlay={{
          marks,
          toolIntervals: visible,
          range,
          fit: () => setFocus(false),
          diameter: Math.max(0, ...visible.map((r) => r.outerDiameter)),
          controls: (
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={!first}
              title={range ? "Full well" : "Focus on BHA"}
              aria-label="Focus on BHA"
              aria-pressed={!!range}
              onClick={() => setFocus(!range)}
            >
              <Focus />
            </Button>
          ),
          draw: (y, scale, choose) => (
            <>
              {!range && td !== null && bit !== null && td > bit && (
                <rect
                  x={97}
                  width={106}
                  y={y(bit)}
                  height={y(td) - y(bit)}
                  fill="var(--subtle)"
                  opacity=".15"
                />
              )}
              {reference != null && (!range || reference >= range.min) && (
                <path
                  d={`M74 ${y(reference)}H214`}
                  stroke="var(--success)"
                  strokeDasharray="4 3"
                />
              )}
              {visible.map((r) => {
                const selected =
                  active === r.id || (!!r.parentId && active === r.parentId);
                return (
                  // biome-ignore lint/a11y/useSemanticElements: Interactive SVG interval.
                  <g
                    key={r.id}
                    role="button"
                    aria-pressed={selected}
                    aria-label={r.name}
                    tabIndex={0}
                    className="cursor-pointer"
                    transform={`translate(150 ${y(r.topMD)})`}
                    onClick={() => choose(r.id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        choose(r.id);
                      }
                    }}
                  >
                    <title>
                      {r.name} · {md(r.topMD)}–{md(r.bottomMD)} ft
                    </title>
                    <ToolBody
                      type={r.type}
                      r={scale * r.outerDiameter}
                      bore={
                        r.innerDiameter === null
                          ? null
                          : scale * r.innerDiameter
                      }
                      h={y(r.bottomMD) - y(r.topMD)}
                      color={
                        selected
                          ? "var(--primary)"
                          : r.kind === "bha"
                            ? "var(--success)"
                            : "var(--subtle)"
                      }
                    />
                  </g>
                );
              })}
            </>
          ),
        }}
      />
      <p className="text-center text-xs text-subtle">
        {range ? "BHA focus · Submerged intervals" : "Full well"}
        {below !== null && ` · Below bit ${md(below)} ft`}
      </p>
    </div>
  );
}
