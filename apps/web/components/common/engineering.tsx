import { Tooltip } from "@base-ui/react/tooltip";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { card } from "./engineering-styles";

type Metric = readonly [LucideIcon, string, string, string, string?, string?];

export function MetricSummary({
  items,
  children,
}: {
  items: readonly Metric[];
  children?: ReactNode;
}) {
  return (
    <article
      className={cn(card, "grid grid-cols-2 gap-y-4 py-5 sm:grid-cols-4")}
    >
      <Tooltip.Provider>
        {items.map(([Icon, name, value, unit, color, hint]) => {
          const style =
            "min-w-0 border-border px-[clamp(14px,2vw,38px)] text-left text-subtle even:border-l sm:not-first:border-l";
          const content = (
            <>
              <span className="mb-1 flex items-center gap-2 font-medium">
                <Icon
                  size={17}
                  className={cn("shrink-0", color ?? "text-primary")}
                />
                {name}
              </span>
              <strong className="mr-1 wrap-anywhere text-xl font-semibold tracking-tight text-foreground lg:text-[26px]">
                {value}
              </strong>{" "}
              {unit}
            </>
          );
          if (!hint)
            return (
              <div key={name} className={style}>
                {content}
              </div>
            );
          return (
            <Tooltip.Root key={name}>
              <Tooltip.Trigger className={cn(style, "cursor-help")}>
                {content}
              </Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Positioner sideOffset={6} className="z-50">
                  <Tooltip.Popup className="max-w-60 rounded-md bg-foreground p-3 text-xs text-background">
                    {hint}
                  </Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          );
        })}
      </Tooltip.Provider>
      {children && <div className="col-span-full -mb-5">{children}</div>}
    </article>
  );
}

export function StatusBadge({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
        className,
      )}
    >
      <span className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function LoadingWorkspace() {
  return (
    <output
      aria-label="Loading report inputs"
      className="block space-y-5 motion-safe:animate-pulse"
    >
      <div className="h-14 w-56 rounded-lg bg-muted" />
      <div className={cn(card, "h-24")} />
      <div className={cn(card, "h-72")} />
    </output>
  );
}
