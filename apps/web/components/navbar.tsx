import { Bell, Info, Settings, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Navbar() {
  return (
    <nav
      aria-label="Main"
      className="flex min-h-14 items-center justify-between gap-2 border-border border-b bg-background px-3 py-2 font-sans text-foreground sm:min-h-16 sm:px-6"
    >
      <h1 className="text-sm font-semibold tracking-tight sm:text-lg">
        Daily Mud Report
      </h1>
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell className="size-4.5" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Information">
          <Info className="size-4.5" />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Settings">
          <Settings className="size-4.5" />
        </Button>
        <div className="ml-1 border-border border-l pl-2 sm:ml-3 sm:pl-4">
          <span className="grid size-8 place-items-center rounded-full bg-muted sm:size-9">
            <UserRound aria-hidden="true" className="size-4.5" />
          </span>
        </div>
      </div>
    </nav>
  );
}
