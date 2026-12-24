import { Expand, Scan, Tags } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { label } from "@/components/common/data-grid/grid";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmt, type preview } from "../_lib/model";
import { schematicScale } from "../_lib/schematic-scale";
import { card, cardFooter, cardHeader, cardTitle } from "./styles";

export function Schematic({
  title = "Well schematic",
  notice,
  overlay,
  data,
  active,
  select,
}: {
  title?: string;
  notice?: string;
  data: Pick<ReturnType<typeof preview>, "geometry" | "bit" | "td"> & {
    errors?: { size: number };
  };
  overlay?: {
    controls: ReactNode;
    range?: { min: number; max: number; relative: boolean; topLabel?: string };
    diameter?: number;
    toolIntervals?: { topMD: number; bottomMD: number }[];
    fit?: () => void;

    marks: { id: string; md: number; title: string; detail?: string }[];
    draw: (
      y: (md: number) => number,
      scale: number,
      choose: (id: string) => void,
    ) => ReactNode;
  };
  active?: string;
  select: (id: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [labels, setLabels] = useState(true);
  const [zoom, setZoom] = useState(1);
  const { geometry, td, bit } = data;
  const intervals = geometry
    .flatMap((r) =>
      r.top_md !== null &&
      r.bottom_md !== null &&
      r.bore_diameter !== null &&
      r.bore_diameter > 0 &&
      r.bottom_md > r.top_md &&
      r.top_md >= 0
        ? [
            {
              id: r.id,
              type: r.section_type,
              top: r.top_md,
              bottom: r.bottom_md,
              bore: r.bore_diameter,
              od: r.section_type === "open_hole" ? null : r.outer_diameter,
            },
          ]
        : [],
    )
    .sort((a, b) => (b.od ?? b.bore) - (a.od ?? a.bore));
  const selected = !overlay && geometry.find((row) => row.id === active);
  const incomplete = overlay
    ? []
    : geometry.flatMap((row) => {
        const missing = [];
        if (row.top_md === null) missing.push("Top MD");
        if (row.bottom_md === null) missing.push("Bottom MD");
        if (row.bore_diameter === null) missing.push("Bore");
        return missing.length ? [{ row, missing }] : [];
      });
  const range = overlay?.range;
  const min = range?.min ?? 0;
  const max =
    range?.max ??
    Math.max(td ?? 0, bit ?? 0, ...intervals.map((i) => i.bottom));
  const scale =
    53 /
    Math.max(
      1,
      overlay?.diameter ?? 0,
      ...intervals.map((i) => i.od ?? i.bore),
    );
  const spacing = overlay?.marks.some((m) => m.title.length > 15) ? 48 : 36;
  const baseHeight = Math.max(
    432,
    150 + (intervals.length + (overlay?.marks.length ?? 0)) * (spacing + 3),
  );
  const { height, y, adjusted } = schematicScale(
    min,
    max,
    baseHeight,
    overlay?.toolIntervals,
  );
  const marks: {
    id: string;
    md: number;
    title: string;
    detail?: string;
    x: number;
  }[] = intervals.map((i) => ({
    id: i.id,
    md: i.bottom,
    title:
      i.type === "open_hole"
        ? "Open hole"
        : i.type.endsWith("liner")
          ? "Liner shoe"
          : "Casing shoe",
    x: 150 + (i.od ?? i.bore) * scale,
  }));
  if (bit !== null) marks.push({ id: "bit", md: bit, title: "Bit", x: 159 });
  if (td !== null) marks.push({ id: "td", md: td, title: "TD", x: 150 });
  if (overlay) marks.push(...overlay.marks.map((m) => ({ ...m, x: 150 })));
  const visible = marks.filter((m) => m.md >= min && m.md <= max);
  visible.sort((a, b) => a.md - b.md);
  let last = 6;
  const annotations = visible.map((m, i) => {
    last = Math.min(
      Math.max(last + spacing, y(m.md)),
      height - 23 - (visible.length - i - 1) * spacing,
    );
    const split = m.title.length > 15 ? m.title.lastIndexOf(" ", 14) : -1;
    const lines =
      split > 0
        ? [m.title.slice(0, split), m.title.slice(split + 1)]
        : [m.title];
    return { ...m, lines, position: last };
  });
  function panel(large: boolean) {
    function choose(id: string) {
      if (large) dialog.current?.close();
      select(id);
    }
    return (
      <article className={card}>
        <header className={cardHeader}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={cardTitle}>{title}</h3>
            {adjusted && (
              <span
                className="rounded-md bg-planned-surface px-2 py-1 text-xs font-medium text-planned"
                title="Short tools are enlarged. Depths and lengths in feet are unchanged."
              >
                Not to scale
              </span>
            )}
          </div>
          <div className="flex">
            {overlay?.controls}
            <Button
              size="icon-sm"
              variant="ghost"
              title={large ? "Close" : "Expand"}
              aria-label={large ? "Close" : "Expand"}
              onClick={() => {
                if (large) dialog.current?.close();
                else {
                  setExpanded(true);
                  dialog.current?.showModal();
                }
              }}
            >
              <Expand />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title="Fit view"
              aria-label="Fit view"
              onClick={() => {
                setZoom(1);
                overlay?.fit?.();
              }}
            >
              <Scan />
            </Button>
            <Button
              size="icon-sm"
              variant="ghost"
              title="Depth labels"
              aria-label="Depth labels"
              aria-pressed={labels}
              onClick={() => setLabels(!labels)}
            >
              <Tags />
            </Button>
          </div>
        </header>
        {notice && (
          <output className="block bg-planned-surface px-4 py-3 text-xs text-planned">
            {notice}
          </output>
        )}
        {selected && (
          <div className="flex flex-wrap gap-x-3 gap-y-1 px-5 pb-3 text-xs text-subtle tabular-nums">
            <strong className="text-primary">
              {label(selected.section_type)}
            </strong>
            <span>
              MD {fmt(selected.top_md)}–{fmt(selected.bottom_md)} ft
            </span>
            <span>Bore {fmt(selected.bore_diameter)} in</span>
            {selected.section_type !== "open_hole" &&
              selected.outer_diameter !== null && (
                <span>OD {fmt(selected.outer_diameter)} in</span>
              )}
          </div>
        )}
        {intervals.length || range || (overlay && max > 0) ? (
          <div
            className={cn(
              "relative overflow-auto",
              large ? "max-h-[74vh]" : "max-h-[65vh]",
            )}
          >
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 size-full"
            >
              <defs>
                <pattern
                  id={large ? "expanded-grid" : "well-grid"}
                  width="20"
                  height="20"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M20 0H0V20"
                    className="fill-none stroke-border/50"
                    strokeWidth="2"
                  />
                </pattern>
              </defs>
              <rect
                width="100%"
                height="100%"
                fill={large ? "url(#expanded-grid)" : "url(#well-grid)"}
              />
            </svg>
            <svg
              className={cn(
                "relative fill-current text-[11px]",
                large ? "max-h-[74vh]" : "max-h-[64vh]",
                zoom === 1 ? "w-full" : "w-[150%]",
              )}
              viewBox={`0 0 340 ${height}`}
              aria-label={
                range?.relative
                  ? "Assembly relative length"
                  : "Measured depth schematic"
              }
            >
              <title>
                {range?.relative ? "Relative length" : "Actual well intervals"}
              </title>
              <path
                d={`M60 36V${height - 40} M60 36H213`}
                stroke="currentColor"
                opacity=".55"
              />
              <text x="65" y="24">
                {range?.topLabel ??
                  (range?.relative
                    ? "Relative length"
                    : min !== 0
                      ? "BHA top"
                      : "Surface")}
              </text>
              {Array.from(
                { length: 6 },
                (_, i) => min + ((max - min) * i) / 5,
              ).map((md) => (
                <g key={md}>
                  <path d={`M54 ${y(md)}h6`} stroke="currentColor" />
                  {labels && (
                    <text x="49" y={y(md) + 4} textAnchor="end">
                      {fmt(Number(md.toFixed(2)))}
                    </text>
                  )}
                </g>
              ))}
              {intervals.map((i) => {
                const radius = i.bore * scale;
                const outside = (i.od ?? i.bore) * scale;
                if (i.top >= max || i.bottom <= min) return null;
                const top = y(Math.max(min, i.top)),
                  bottom = y(Math.min(max, i.bottom));
                const open = i.type === "open_hole";
                const selected = i.id === active;
                const color = selected
                  ? "var(--primary)"
                  : open
                    ? "#95724b"
                    : "#6286a9";
                return (
                  // biome-ignore lint/a11y/useSemanticElements: SVG groups cannot contain HTML buttons.
                  <g
                    key={i.id}
                    role="button"
                    aria-hidden={overlay ? true : undefined}
                    tabIndex={overlay ? undefined : 0}
                    aria-label={label(i.type)}
                    aria-pressed={overlay ? undefined : selected}
                    onClick={() => choose(i.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        choose(i.id);
                      }
                    }}
                    className={
                      overlay ? "pointer-events-none" : "cursor-pointer"
                    }
                  >
                    <title>{`${label(i.type)} · ${fmt(i.bore)} in · ${fmt(i.top)}–${fmt(i.bottom)} ft`}</title>
                    <rect
                      x={150 - radius}
                      y={top}
                      width={2 * radius}
                      height={bottom - top}
                      fill={selected ? "#93c5fd" : "#bae6fd"}
                      fillOpacity=".42"
                    />
                    {[-1, 1].map((side) => (
                      <g
                        key={side}
                        transform={`translate(150 0) scale(${side} 1)`}
                        fill={color}
                        stroke={color}
                      >
                        {i.od !== null && (
                          <rect
                            x={radius}
                            y={top}
                            width={Math.max(0, outside - radius)}
                            height={bottom - top}
                            fillOpacity=".65"
                          />
                        )}
                        <path
                          d={`M${radius} ${top}V${bottom}`}
                          strokeDasharray={open ? "5 3" : undefined}
                          strokeWidth={selected ? 2.6 : 1.5}
                        />
                        {!open && i.bottom <= max && (
                          <path d={`M${outside} ${bottom}h8l-8 -9Z`} />
                        )}
                      </g>
                    ))}
                  </g>
                );
              })}
              <path
                d={`M150 36V${height - 40}`}
                stroke="#7392ac"
                strokeDasharray="5 5"
                pointerEvents="none"
              />
              {overlay?.draw(y, scale, choose)}
              {bit !== null && bit >= min && bit <= max && (
                <path
                  d={`M141 ${y(bit) - 8}h18l-3 8h-12Z`}
                  pointerEvents="none"
                  fill="var(--success)"
                />
              )}
              {td !== null && td >= min && td <= max && (
                <path
                  d={`M128 ${y(td)}h44`}
                  stroke="currentColor"
                  strokeWidth="2"
                />
              )}
              {(labels || !!overlay?.diameter) &&
                annotations.map((m) => (
                  <g
                    key={m.id}
                    pointerEvents="none"
                    fill={
                      m.id === active
                        ? "var(--primary)"
                        : m.id === "bit"
                          ? "var(--success)"
                          : "currentColor"
                    }
                  >
                    <path
                      d={`M${m.x} ${y(m.md)}H214L234 ${m.position}h6`}
                      stroke="currentColor"
                      opacity=".55"
                      fill="none"
                    />
                    <text x="245" y={m.position - 2} fontWeight="600">
                      {m.lines.map((line, index) => (
                        <tspan
                          key={index === 0 ? "first" : "second"}
                          x="245"
                          y={m.position - 2 - (m.lines.length - index - 1) * 13}
                        >
                          {line.length > 15 ? `${line.slice(0, 14)}…` : line}
                        </tspan>
                      ))}
                    </text>
                    {labels && (
                      <text x="245" y={m.position + 12}>
                        {m.detail ?? `${fmt(m.md)} ft`}
                      </text>
                    )}
                  </g>
                ))}
            </svg>
          </div>
        ) : !incomplete.length && !data.errors?.size ? (
          <p className="p-6 text-subtle">
            Enter Top MD, Bottom MD and Bore to draw the well.
          </p>
        ) : null}
        {incomplete.length > 0 && (
          <div className="grid gap-2 px-5 pb-4 text-xs text-subtle">
            <strong>Complete actual geometry to draw these sections</strong>
            {incomplete.map(({ row, missing }) => (
              <button
                key={row.id}
                type="button"
                className={cn(
                  "text-left hover:underline",
                  row.id === active && "text-primary",
                )}
                onClick={() => choose(row.id)}
              >
                {label(row.section_type)} · Enter {missing.join(" and ")}
              </button>
            ))}
          </div>
        )}
        {(!!data.errors?.size ||
          (overlay && intervals.length < geometry.length)) && (
          <p className="px-4 py-2 text-subtle">
            Incomplete or invalid sections are omitted. Check MD and bore.
          </p>
        )}
        <footer className={cardFooter}>
          {range?.relative ? "Relative feet" : "MD in feet"}{" "}
          <button type="button" onClick={() => setZoom(zoom === 1 ? 1.5 : 1)}>
            {zoom === 1 ? "Zoom +" : "Zoom −"}
          </button>
          {adjusted ? "Short tools enlarged" : "Width not to scale"}
        </footer>
      </article>
    );
  }
  return (
    <aside
      className={
        overlay ? "min-w-0" : "min-w-0 min-[1151px]:sticky min-[1151px]:top-3"
      }
    >
      {panel(false)}
      <dialog
        className="m-auto w-[min(94vw,680px)] rounded-xl backdrop:bg-black/40"
        ref={dialog}
        aria-label={`Expanded ${title}`}
        onClose={() => setExpanded(false)}
      >
        {expanded && panel(true)}
      </dialog>
    </aside>
  );
}
