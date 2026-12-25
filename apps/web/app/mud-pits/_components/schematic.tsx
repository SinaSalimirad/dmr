import { cn } from "@/lib/utils";
import type { Editor } from "../_hooks/use-mud-readings";
import { effectiveSystem, fmt, types } from "../_lib/readings";
import { routing } from "./cells";
import { card, header, systemTone, title } from "./styles";

export function Tanks({ e }: { e: Editor }) {
  return (
    <article className={card}>
      <header className={header}>
        <h2 className={title}>Tank overview</h2>
        <span className="text-xs text-subtle">Capacity used</span>
      </header>
      <div className="grid max-h-[49vh] overflow-auto border-t border-border scrollbar-none sm:grid-cols-2 min-[1300px]:grid-cols-1">
        {!e.current.length && (
          <p className="p-2 text-subtle">No pits in this report.</p>
        )}
        {e.groups.map((g) =>
          g.indices.map((index) => {
            const row = e.current[index];
            const { level, observation } = e.result.details[index];
            const selected = e.pit ? e.pit.id === row.id : e.group === g;
            const system = g.system ? effectiveSystem(row, g.system) : null;
            const color = systemTone(
              e.data.systems.findIndex((s) => s.id === g.id),
            );
            return (
              <button
                type="button"
                key={row.id}
                aria-pressed={selected}
                onClick={() => e.reveal(row)}
                className={cn(
                  "flex items-center gap-3 border-b border-l-2 border-b-border px-4 py-3 text-left last:border-b-0",
                  selected
                    ? "border-l-primary bg-actual-surface"
                    : "border-l-transparent hover:bg-workspace",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "relative grid h-14 w-10 shrink-0 place-items-center overflow-hidden rounded-b-lg border-2 bg-workspace",
                    color,
                  )}
                >
                  {level ? (
                    <span
                      className="absolute inset-x-0 bottom-0 bg-current opacity-75 motion-safe:transition-[height]"
                      style={{ height: `${level.fill}%` }}
                    />
                  ) : (
                    "?"
                  )}
                </span>
                <span className="grid min-w-0 flex-1 gap-1 text-xs">
                  <span className="flex justify-between gap-2">
                    <strong className="wrap-anywhere">{row.name}</strong>
                    <span className="shrink-0">{routing(row)}</span>
                  </span>
                  <span className="wrap-anywhere">
                    <span
                      className={cn(
                        "mr-1 inline-block size-2 rounded-full bg-current",
                        color,
                      )}
                    />
                    {system ? `${system.name} · ${types[system.type]}` : g.name}
                  </span>
                  <span className="text-subtle">
                    {level ? fmt(observation.volume, 4) : "Unknown"} /{" "}
                    {fmt(row.capacity, 4)} bbl{" "}
                    {level && ` · ${fmt(level.fill, 1)}%`}
                  </span>
                </span>
              </button>
            );
          }),
        )}
      </div>
    </article>
  );
}
