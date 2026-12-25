import {
  card,
  cardHeader,
  cardTitle,
} from "@/components/common/engineering-styles";
import { fmt } from "@/lib/engineering-format";
import { cn } from "@/lib/utils";
import type { Preview } from "../_lib/pumps";
import { Badge } from "./pump-table";

const colors = ["bg-primary", "bg-success", "bg-planned", "bg-subtle"];

export function Contribution({
  data,
  selected,
  select,
}: {
  data: Preview;
  selected?: string;
  select: (id: string) => void;
}) {
  const { total, report, contributions, routed } = data;
  return (
    <article className={cn(card, "@container")}>
      <header className={cardHeader}>
        <h2 className={cardTitle}>Circulation contribution</h2>
        <span className="text-xs text-subtle">{routed.length} on loop</span>
      </header>
      <div className="px-5 pb-4">
        <p className="text-xs text-subtle">Total loop flow</p>
        <p className="mt-1">
          <strong className="text-xl">{fmt(total)}</strong> gpm
          <span className="ml-3 text-subtle">
            {fmt(report?.flowBpm)} bbl/min
          </span>
        </p>
        {total !== null && total > 0 ? (
          <div
            aria-hidden
            className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-workspace"
          >
            {contributions.map(
              ({ pump, percent }) =>
                percent !== null &&
                percent > 0 && (
                  <span
                    key={pump.row.id}
                    className={colors[pump.index % colors.length]}
                    style={{ width: `${percent}%` }}
                  />
                ),
            )}
          </div>
        ) : (
          <p className="mt-2 text-xs text-subtle">
            {!routed.length
              ? "No pumps connected."
              : total === 0
                ? "No flow to distribute."
                : "Shares require complete flow data for every connected pump."}
          </p>
        )}
      </div>
      <div className="max-h-72 overflow-y-auto">
        {contributions.map(({ pump, flow, percent }) => {
          const color = colors[pump.index % colors.length];
          return (
            <button
              type="button"
              key={pump.row.id}
              aria-pressed={selected === pump.row.id}
              onClick={() => {
                select(pump.row.id);
                const cell = document.getElementById(`cell-${pump.row.id}-0`);
                const container = cell?.closest("[data-slot=table-container]");
                if (
                  cell &&
                  container &&
                  container.scrollHeight > container.clientHeight
                ) {
                  container.scrollTop =
                    cell.offsetTop -
                    (container.clientHeight - cell.offsetHeight) / 2;
                }
              }}
              className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t border-border px-5 py-3 text-left hover:bg-workspace aria-pressed:bg-actual-surface @min-[440px]:grid-cols-[minmax(0,1fr)_118px_98px_64px]"
            >
              <span className="flex min-w-0 items-center gap-2 font-medium">
                <span
                  className={cn(
                    "size-2 shrink-0 rounded-full",
                    pump.row.routed ? color : "bg-border",
                  )}
                />
                <span className="truncate" title={pump.name}>
                  {pump.name}
                </span>
              </span>
              <span className="justify-self-end">
                <Badge status={pump.status} />
              </span>
              <span className="text-xs @min-[440px]:text-right">
                {fmt(flow)} <span className="text-subtle">gpm</span>
              </span>
              <span className="text-right text-xs font-medium">
                {percent === null ? "—" : `${fmt(percent, 1)}%`}
                {percent !== null && (
                  <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-border/70">
                    <span
                      className={cn("block h-full rounded-full", color)}
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </article>
  );
}
