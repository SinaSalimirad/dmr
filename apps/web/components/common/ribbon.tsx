"use client";

import { Tabs } from "@animate-ui/react/primitives/base-ui/tabs";
import { ChevronDown, ChevronUp, PanelLeft, PanelTop } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const tabs = [
  "Home",
  "Data",
  "Mud",
  "Geometry",
  "Equipment",
  "Calculations",
  "Reports",
  "Administration",
];

export function Ribbon() {
  const [collapsed, setCollapsed] = useState(false);
  const [compact, setCompact] = useState(false);
  const toggleLabel = collapsed ? "Expand ribbon" : "Collapse ribbon";
  return (
    <Tabs.Root
      defaultValue="Geometry"
      onValueChange={() => setCollapsed(false)}
      id="robbin"
      aria-label="Ribbon"
      className="min-w-0 border-b border-[#dfe7f3] bg-white font-sans text-[#101932] dark:border-slate-700 dark:bg-background dark:text-foreground"
    >
      <div className="flex h-[35px] items-stretch justify-between">
        <Tabs.List
          activateOnFocus
          aria-label="Ribbon tabs"
          className="relative flex overflow-x-auto px-3 [scrollbar-width:none]"
        >
          {tabs.map((tab) => (
            <Tabs.Tab
              key={tab}
              value={tab}
              onClick={() => setCollapsed(false)}
              className="relative shrink-0 px-4 text-[13px] font-medium enabled:cursor-pointer aria-selected:font-semibold aria-selected:text-[#0054db] dark:aria-selected:text-blue-400"
            >
              {tab}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator className="pointer-events-none absolute bottom-0 left-3 h-[3px] w-[calc(var(--active-tab-width)-1.5rem)] translate-x-[var(--active-tab-left)] rounded-t-full bg-[#0054db] transition-[translate,width] duration-200 ease-out motion-reduce:transition-none dark:bg-blue-400" />
        </Tabs.List>
        <div className="flex shrink-0 items-center gap-2 pr-3 pl-1">
          <DropdownMenu>
            <DropdownMenuTrigger
              aria-label="Ribbon layout"
              className="flex cursor-pointer items-center gap-1 rounded p-1 hover:bg-muted"
            >
              <PanelTop size={16} />
              <ChevronDown size={14} />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40">
              <DropdownMenuItem
                onClick={() => {
                  setCompact(false);
                  setCollapsed(false);
                }}
              >
                Classic ribbon
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  setCompact(true);
                  setCollapsed(false);
                }}
              >
                Compact ribbon
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            type="button"
            aria-label={toggleLabel}
            title={toggleLabel}
            aria-expanded={!collapsed}
            aria-controls="ribbon-tools"
            onClick={() => setCollapsed(!collapsed)}
            className="grid size-[22px] cursor-pointer place-items-center rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-muted"
          >
            <ChevronUp
              size={12}
              className={cn("transition-transform", collapsed && "rotate-180")}
            />
          </button>
        </div>
      </div>
      <div
        id="ribbon-tools"
        hidden={collapsed}
        className="overflow-clip border-[#dfe7f3] border-t dark:border-slate-700"
      >
        {tabs.map((tab) => (
          <Tabs.Panel
            key={tab}
            value={tab}
            className={cn("px-4 py-2", compact ? "min-h-12" : "min-h-[95px]")}
          >
            {tab === "Geometry" && (
              <div className="w-fit">
                <Link
                  href="/?view=wellbore"
                  scroll={false}
                  className={cn(
                    "flex items-center justify-center gap-1 rounded text-xs font-medium hover:bg-blue-50 dark:hover:bg-muted",
                    compact ? "h-8 px-3" : "h-14 w-[86px] flex-col",
                  )}
                >
                  <PanelLeft
                    size={22}
                    strokeWidth={1.7}
                    aria-hidden="true"
                    className="text-[#0054db] dark:text-blue-400"
                  />
                  Wellbore
                </Link>
                {!compact && (
                  <div className="mt-2 text-center text-[11px] leading-[15px] text-[#52698d] dark:text-slate-400">
                    Wellbores
                  </div>
                )}
              </div>
            )}
          </Tabs.Panel>
        ))}
      </div>
    </Tabs.Root>
  );
}
