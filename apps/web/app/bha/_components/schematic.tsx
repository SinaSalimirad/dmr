import { calculateBha } from "@dmr/calculations";
import { ListTree } from "lucide-react";
import { useEffect, useState } from "react";
import { ToolBody } from "@/components/common/hydraulics/tool-body";
import { Button } from "@/components/ui/button";
import { Schematic } from "../../wellbore/_components/schematic";
import type { Editor } from "../_hooks/use-bha-editor";
import { toolName } from "../_lib/assembly";

export function AssemblySchematic({ e }: { e: Editor }) {
  const [labels, setLabels] = useState(true);
  // Keep the fallback local to the drawing. Calculations and saving use the current draft.
  const [lastValid, setLastValid] = useState(
    () =>
      e.committedAssembly ??
      calculateBha(e.day.snapshot.bha, e.day.snapshot.operating.bit_depth),
  );
  useEffect(() => {
    if (e.committedAssembly) setLastValid(e.committedAssembly);
  }, [e.committedAssembly]);
  if (!e.rows.length) return null;
  const stale = !e.result.assembly;
  const assembly = e.result.assembly ?? e.committedAssembly ?? lastValid;
  if (!assembly.length)
    return (
      <aside className="rounded-xl border border-border bg-background p-5">
        <h3 className="text-base font-semibold">BHA schematic</h3>
        <output className="block mt-2 text-sm text-subtle">
          Complete the required fields to draw the assembly.
        </output>
      </aside>
    );
  const start = assembly.top ?? 0;
  const parts = assembly.intervals.map((p) => ({
    ...p,
    topMD: Math.max(0, p.topMD - start),
    bottomMD: p.bottomMD - start,
  }));
  const marks = parts.flatMap((p, i) => {
    if (p.component && !labels && parts[i - 1]?.toolId === p.toolId) return [];
    return [
      {
        id: p.component?.id ?? p.toolId,
        md: p.topMD,
        title: labels && p.component ? p.component.name : toolName(p.type),
      },
    ];
  });
  return (
    <div className="min-w-0 space-y-3 [@media(min-width:1151px)_and_(min-height:750px)]:sticky top-3">
      <Schematic
        title="BHA schematic"
        data={{ geometry: [], bit: null, td: null }}
        active={e.part?.id ?? e.tool?.id}
        select={e.reveal}
        notice={
          stale
            ? "Showing the last valid assembly until the current inputs are valid."
            : undefined
        }
        overlay={{
          range: {
            min: 0,
            max: assembly.length,
            relative: true,
            topLabel: "From BHA top",
          },
          marks,
          toolIntervals: parts,
          diameter: Math.max(...parts.map((p) => p.outerDiameter)),
          controls: parts.some((p) => p.component) && (
            <Button
              variant="ghost"
              size="icon-sm"
              title="Component labels"
              aria-label="Component labels"
              aria-pressed={labels}
              onClick={() => setLabels(!labels)}
            >
              <ListTree />
            </Button>
          ),
          draw: (y, scale, choose) => (
            <>
              {parts.map((p) => {
                const id = p.component?.id ?? p.toolId;
                const selected = e.part
                  ? e.part.id === id
                  : e.tool?.id === p.toolId;
                const name =
                  toolName(p.type) +
                  (p.component ? ` · ${p.component.name}` : "");
                const top = y(p.topMD);
                return (
                  // biome-ignore lint/a11y/useSemanticElements: Interactive SVG interval.
                  <g
                    key={id}
                    role="button"
                    aria-label={name}
                    aria-pressed={selected}
                    tabIndex={0}
                    className="cursor-pointer"
                    transform={`translate(150 ${top})`}
                    onClick={() => choose(id)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        choose(id);
                      }
                    }}
                  >
                    <title>
                      {name} · {p.length} ft · OD {p.outerDiameter} in
                    </title>
                    <ToolBody
                      type={p.type}
                      r={scale * p.outerDiameter}
                      bore={
                        p.innerDiameter === null
                          ? null
                          : p.innerDiameter * scale
                      }
                      h={y(p.bottomMD) - top}
                      color={
                        selected
                          ? e.part
                            ? "var(--success)"
                            : "var(--primary)"
                          : "#62738b"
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
        <span className="text-primary">Selected tool</span> ·{" "}
        <span className="text-success">Selected component</span>
      </p>
    </div>
  );
}
