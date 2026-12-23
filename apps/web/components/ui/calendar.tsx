"use client";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { DayPicker } from "react-day-picker";
import { buttonVariants } from "@/components/ui/button";
import { calendarDate } from "@/lib/report-date";
import { cn } from "@/lib/utils";

const nav = buttonVariants({ variant: "ghost", size: "icon-sm" });
export function Calendar({
  selected,
  onSelect,
}: {
  selected: Date;
  onSelect: (date: Date) => void;
}) {
  const [month, setMonth] = useState(selected);
  const year = month.getFullYear();
  return (
    <DayPicker
      mode="single"
      required
      autoFocus
      showOutsideDays
      selected={selected}
      onSelect={onSelect}
      month={month}
      onMonthChange={setMonth}
      captionLayout="dropdown"
      navLayout="around"
      startMonth={calendarDate(`${Math.max(1, year - 100)}-01-01`)}
      endMonth={calendarDate(`${Math.min(9999, year + 100)}-12-01`)}
      classNames={{
        root: "p-3 text-[13px] tabular-nums",
        month: "relative",
        month_caption: "flex h-8 items-center justify-center mb-2",
        button_previous: cn(nav, "absolute top-0 left-0"),
        button_next: cn(nav, "absolute top-0 right-0"),
        dropdowns: "flex gap-1",
        dropdown_root:
          "relative rounded-md border border-border focus-within:ring-2 focus-within:ring-ring",
        dropdown: "absolute inset-0 size-full cursor-pointer opacity-0",
        caption_label: "flex items-center gap-1 px-2 py-1 font-medium",
        month_grid: "border-collapse",
        weekday: "h-8 text-xs font-normal text-foreground/60",
        day: "p-0 text-center",
        day_button: cn(
          buttonVariants({ variant: "ghost", size: "icon" }),
          "size-[min(36px,calc((100vw-52px)/7))] cursor-pointer text-[13px] font-normal",
        ),
        today:
          "[&_button]:ring-1 [&_button]:ring-inset [&_button]:ring-primary [&_button]:font-bold",
        selected:
          "[&_button]:bg-primary [&_button]:text-primary-foreground [&_button]:hover:bg-primary/90",
        outside: "text-foreground/45",
        hidden: "invisible",
      }}
      components={{
        Chevron: ({ orientation }) => {
          const Icon =
            orientation === "left"
              ? ChevronLeft
              : orientation === "right"
                ? ChevronRight
                : ChevronDown;
          return <Icon size={15} />;
        },
      }}
    />
  );
}
