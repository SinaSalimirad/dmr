"use client";
import { Tooltip } from "@base-ui/react/tooltip";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { type ReactElement, useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useReportDateState } from "@/hooks/use-report-date";
import { calendarDate, localDate, reportDate } from "@/lib/report-date";

function Hint({ text, children }: { text: string; children: ReactElement }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger render={children} />
      <Tooltip.Portal>
        <Tooltip.Positioner sideOffset={6} className="z-60">
          <Tooltip.Popup className="rounded-md bg-foreground px-2 py-1 text-xs text-background">
            {text}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}
export function ReportDatePicker() {
  const { date, request, shift, today, busy, pending } = useReportDateState();
  const [open, setOpen] = useState(false);
  const disabled = !date || busy || !!pending;
  function arrow(step: -1 | 1) {
    const text = step === 1 ? "Next day" : "Previous day";
    const Icon = step === 1 ? ChevronRight : ChevronLeft;
    return (
      <Hint text={text}>
        <Button
          aria-label={text}
          variant="ghost"
          size="icon-sm"
          disabled={disabled}
          onClick={() => {
            setOpen(false);
            shift(step);
          }}
        >
          <Icon />
        </Button>
      </Hint>
    );
  }
  return (
    <div className="mx-1 flex items-center gap-1 border-x border-border px-1 sm:mx-2 sm:px-2">
      <Tooltip.Provider>
        <div className="hidden sm:flex">{arrow(-1)}</div>
        {!date ? (
          <output
            aria-label="Loading report date"
            className="h-9 w-28 animate-pulse rounded-md bg-muted sm:w-36"
          />
        ) : (
          <Popover open={open} onOpenChange={setOpen}>
            <Hint text="Select report date">
              <PopoverTrigger
                render={
                  <Button
                    disabled={disabled}
                    variant="outline"
                    aria-label={`Select report date, ${reportDate(date)}`}
                    className="h-9 w-28 gap-1 rounded-md border-border px-2 text-xs font-medium tabular-nums shadow-none sm:w-36 sm:gap-2 sm:px-3 sm:text-[13px]"
                  />
                }
              >
                <CalendarDays size={16} />
                {reportDate(date)}
              </PopoverTrigger>
            </Hint>
            <PopoverContent>
              <Calendar
                selected={calendarDate(date)}
                onSelect={(day) => {
                  setOpen(false);
                  request(localDate(day));
                }}
              />
              <footer className="flex items-center justify-between border-t border-border p-2">
                <Hint text="Go to today">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setOpen(false);
                      today();
                    }}
                  >
                    Today
                  </Button>
                </Hint>
                <div className="flex gap-2 sm:hidden">
                  {arrow(-1)}
                  {arrow(1)}
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  Close
                </Button>
              </footer>
            </PopoverContent>
          </Popover>
        )}
        <div className="hidden sm:flex">{arrow(1)}</div>
      </Tooltip.Provider>
    </div>
  );
}
