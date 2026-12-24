import { ArrowDownUp, Cylinder } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Schematic } from "../../wellbore/_components/schematic";
import type { Snapshot, Value } from "../_lib/model";
import { IntervalDetails, type Selection } from "./intervals";

export function HydraulicSchematic({
  rows,
  selected,
  select,
  snapshot,
  flow,
}: Selection & { snapshot: Snapshot; flow: Value }) {
  const [arrows, toggleArrows] = useState(true);
  const [pipe, togglePipe] = useState(true);
  const {
    bit_depth: bit,
    total_depth: td,
    surface_return_md: reference,
  } = snapshot.operating;
  const marks = [{ id: "return", md: reference, title: "Return MD" }];
  if (pipe)
    for (const row of rows) {
      const title = row.element
        .split(" · ")[0]
        .replace("Heavy weight drill pipe", "HWDP");
      if (marks.at(-1)?.title !== title)
        marks.push({ id: row.id, md: row.topMD, title });
    }
  const blocked = rows.some((row) => row.innerDiameter === 0);
  const hasFlow = flow != null && flow > 0 && !blocked;
  return (
    <div className="min-w-0 space-y-3 [@media(min-width:1151px)_and_(min-height:750px)]:sticky top-3">
      <Schematic
        data={{ geometry: snapshot.sections, bit, td }}
        active={selected?.id}
        select={select}
        overlay={{
          marks,
          controls: (
            <>
              <Button
                size="icon-sm"
                variant="ghost"
                title="Flow direction"
                aria-label="Flow direction"
                aria-pressed={arrows}
                disabled={!hasFlow}
                onClick={() => toggleArrows(!arrows)}
              >
                <ArrowDownUp />
              </Button>
              <Button
                size="icon-sm"
                variant="ghost"
                title="Drill string"
                aria-label="Drill string"
                aria-pressed={pipe}
                onClick={() => togglePipe(!pipe)}
              >
                <Cylinder />
              </Button>
            </>
          ),
          draw: (y, scale, choose) => (
            <>
              {td !== null && bit !== null && td > bit && (
                <rect
                  x={97}
                  y={y(bit)}
                  width={106}
                  height={y(td) - y(bit)}
                  fill="#94a3b8"
                  opacity=".3"
                />
              )}
              <path
                d={`M80 ${y(reference)}h134`}
                stroke="currentColor"
                strokeDasharray="3 3"
              />
              {rows.map((i) => {
                const top = y(i.topMD),
                  height = y(i.bottomMD) - top;
                const bore = i.boreDiameter * scale;
                const outer = Math.min(i.outerDiameter * scale, bore * 0.76);
                const inner =
                  i.innerDiameter === null
                    ? null
                    : (outer * i.innerDiameter) / i.outerDiameter;
                const active = selected?.id === i.id;
                const gap = (bore - outer) / 2;
                const count = Math.max(1, Math.floor(height / 65));
                const arrow = Math.min(4, gap * 0.84, height / 6);
                return (
                  // biome-ignore lint/a11y/useSemanticElements: SVG segments support keyboard selection.
                  <g
                    key={i.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={active}
                    aria-label={`${i.element} ${i.range} ft`}
                    className="cursor-pointer"
                    transform={`translate(150 ${top})`}
                    onClick={() => choose(i.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        choose(i.id);
                      }
                    }}
                  >
                    <title>{`${i.element} · ${i.range} ft`}</title>
                    <rect
                      x={-bore}
                      width={2 * bore}
                      height={height}
                      fill={active ? "#2165da" : "#079884"}
                      opacity={active ? 0.35 : 0.1}
                    />
                    {pipe && (
                      <>
                        <rect
                          x={-outer}
                          width={2 * outer}
                          height={height}
                          fill={active ? "#185adc" : "#64748b"}
                        />
                        {inner !== null && (
                          <rect
                            x={-inner}
                            width={2 * inner}
                            height={height}
                            fill="#bfdbfe"
                          />
                        )}
                        <path d={`M${-outer} 0H${outer}`} stroke="#475569" />
                      </>
                    )}
                    {arrows &&
                      hasFlow &&
                      height > 5 &&
                      Array.from(
                        { length: count },
                        (_, j) => ((j + 0.5) * height) / count,
                      ).map((mid) => (
                        <g
                          key={mid}
                          transform={`translate(0 ${mid})`}
                          fill="none"
                          strokeWidth={Math.min(2, arrow)}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          {[-1, 1].map((side) => (
                            <path
                              key={side}
                              transform={`translate(${side * (outer + gap)} 0)`}
                              stroke="#079884"
                              d={`M0 ${2 * arrow}V${-2 * arrow}m${-arrow} ${arrow}l${arrow} ${-arrow}l${arrow} ${arrow}`}
                            />
                          ))}
                          {inner !== 0 && (
                            <path
                              stroke="#2165da"
                              d={`M0 ${-2 * arrow}V${2 * arrow}m${-arrow} ${-arrow}l${arrow} ${arrow}l${arrow} ${-arrow}`}
                            />
                          )}
                        </g>
                      ))}
                  </g>
                );
              })}
            </>
          ),
        }}
      />
      <div className="flex justify-center gap-5 text-xs font-medium">
        {blocked ? (
          "Zero ID · Verify flow passage"
        ) : !hasFlow ? (
          flow === 0 ? (
            "No flow"
          ) : (
            "Flow unknown"
          )
        ) : !rows.length ? (
          "Return path unavailable"
        ) : arrows ? (
          <>
            <span className="text-primary">↓ Down string</span>
            <span className="text-success">↑ Annulus return</span>
          </>
        ) : (
          "Flow arrows hidden"
        )}
      </div>
      {selected && <IntervalDetails row={selected} />}
    </div>
  );
}
