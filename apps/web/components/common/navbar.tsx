import { Bell, Info, Settings } from "lucide-react";
import Link from "next/link";
import { AccountMenu } from "@/components/common/account-menu";
import { Button } from "@/components/ui/button";
import { WellSelector } from "@/providers/active-well";
import { ReportDatePicker } from "./report-date-picker";

export function Navbar() {
  return (
    <nav
      aria-label="Main"
      className="flex flex-wrap min-h-14 items-center justify-between gap-0 sm:gap-2 border-border border-b bg-background px-1.5 sm:px-3 py-2 font-sans text-foreground sm:min-h-16 sm:px-6"
    >
      <Link
        href="/"
        aria-label="Daily overview"
        className="min-w-0 truncate text-sm font-semibold tracking-tight sm:text-lg"
      >
        <span className="hidden sm:inline">Daily Mud Report</span>
        <span className="sm:hidden">DMR</span>
      </Link>
      <div className="flex flex-wrap items-center gap-0 sm:gap-1">
        <WellSelector />
        <ReportDatePicker />
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:size-7"
          aria-label="Notifications"
        >
          <Bell className="size-4.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:size-7"
          aria-label="Information"
        >
          <Info className="size-4.5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="max-sm:size-7"
          aria-label="Settings"
        >
          <Settings className="size-4.5" />
        </Button>
        <div className="ml-1 border-border border-l pl-2 sm:ml-3 sm:pl-4">
          <AccountMenu />
        </div>
      </div>
    </nav>
  );
}
