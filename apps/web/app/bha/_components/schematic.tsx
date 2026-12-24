import { Focus, ListTree } from "lucide-react";
import { useState } from "react";
import { ToolBody } from "@/components/common/hydraulics/tool-body";
import { Button } from "@/components/ui/button";
import { Schematic } from "../../wellbore/_components/schematic";
import type { Editor } from "../_hooks/use-bha-editor";
import { toolName } from "../_lib/assembly";

export function AssemblySchematic({ e }: { e: Editor }) {
  const [focus, setFocus] = useState(false);
  const [labels, setLabels] = useState(true);
  const { assembly, report } = e.result;
  const { sections, operating } = e.day.snapshot;
  const {
    bit_depth: bit,
    total_depth: td,
    surface_return_md: reference,
  } = operating;
  const relative = bit === null && !!assembly?.length;
  const range =
    assembly?.length && (focus || relative)
      ? { min: assembly.top ?? 0, max: bit ?? assembly.length, relative }
      : undefined;
  const intervals = report?.drillString?.intervals;
  const pipe = !range && intervals?.find((i) => i.kind === "drill_pipe");
  const configured = assembly?.intervals ?? [];
  const resolved = intervals?.filter((i) => i.kind === "bha");
  const parts =
    !range && resolved
      ? resolved.map((part, i) => ({
          ...configured[configured.length - resolved.length + i],
          ...part,
        }))
      : configured.filter((p) => range || p.bottomMD > 0);
  const marks = parts.flatMap((p, i) => {
    if (p.component && !labels && parts[i - 1]?.toolId === p.toolId) return [];
    return [
      {
        id: p.component?.id ?? p.toolId,
        md: range ? p.topMD : Math.max(0, p.topMD),
        title: labels && p.component ? p.component.name : toolName(p.type),
      },
    ];
  });
  if (pipe)
    marks.unshift({ id: "uniform", md: pipe.topMD, title: "Drill pipe" });
  if (!relative && reference > 0)
    marks.push({ id: "return", md: reference, title: "Return MD" });
  return (
    <div className="min-w-0 space-y-3 [@media(min-width:1151px)_and_(min-height:750px)]:sticky top-3">
      <Schematic
        data={{
          geometry: relative ? [] : sections,
          bit,
          td: relative ? null : td,
        }}
        active={e.part?.id ?? e.tool?.id}
        select={e.reveal}
        overlay={{
          range,
          marks,
          diameter: Math.max(
            pipe ? pipe.outerDiameter : 0,
            ...parts.map((p) => p.outerDiameter),
          ),
          fit: () => setFocus(false),
          controls: (
            <>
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
              <Button
                variant="ghost"
                size="icon-sm"
                title={focus ? "Full well" : "Focus on BHA"}
                aria-label="Focus on BHA"
                aria-pressed={!!range}
                disabled={!configured.length || relative}
                onClick={() => setFocus(!focus)}
              >
                <Focus />
              </Button>
            </>
          ),
          draw: (y, scale, choose) => (
            <>
              {pipe && (
                <g transform={`translate(150 ${y(pipe.topMD)})`}>
                  <title>Uniform drill pipe</title>
                  <ToolBody
                    type="drill_pipe"
                    color="#72869c"
                    h={y(pipe.bottomMD) - y(pipe.topMD)}
                    r={pipe.outerDiameter * scale}
                    bore={
                      pipe.innerDiameter === null
                        ? null
                        : pipe.innerDiameter * scale
                    }
                  />
                </g>
              )}
              {parts.map((p) => {
                const id = p.component?.id ?? p.toolId;
                const selected = e.part
                  ? e.part.id === id
                  : e.tool?.id === p.toolId;
                const name =
                  toolName(p.type) +
                  (p.component ? ` · ${p.component.name}` : "");
                const top = y(Math.max(range?.min ?? 0, p.topMD));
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
        {relative
          ? "Relative length · Bit depth unavailable"
          : range
            ? "BHA focus · Configured geometry"
            : "Full well"}{" "}
        · <span className="text-primary">Selected tool</span> ·{" "}
        <span className="text-success">Selected component</span>
      </p>
    </div>
  );
}
