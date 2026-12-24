"use client";
import { LoaderCircle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { useReportDateState } from "@/hooks/use-report-date";
import { reportDate } from "@/lib/report-date";
export function UnsavedChangesDialog() {
  const { switchingWell, pending, date, resolve, saving, busy } =
    useReportDateState();
  const locked = saving || busy;
  return (
    <AlertDialog
      open={!!pending}
      onOpenChange={(open) => {
        if (!open) void resolve("cancel");
      }}
    >
      <AlertDialogContent
        data-theme="engineering"
        onKeyDown={(event) => {
          if (event.ctrlKey || event.metaKey) event.stopPropagation();
        }}
      >
        <AlertDialogTitle className="text-lg font-semibold">
          Unsaved changes
        </AlertDialogTitle>
        <AlertDialogDescription className="text-sm leading-6 text-foreground/75">
          You have unsaved changes for {date && reportDate(date)}. Save or
          discard them before switching to{" "}
          {switchingWell ? "another well" : pending && reportDate(pending)}.
        </AlertDialogDescription>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            variant="outline"
            disabled={locked}
            onClick={() => resolve("cancel")}
          >
            Cancel
          </Button>
          <Button
            variant="ghost"
            className="text-destructive"
            disabled={locked}
            onClick={() => resolve("discard")}
          >
            Discard changes
          </Button>
          <Button disabled={locked} onClick={() => resolve("save")}>
            {saving && <LoaderCircle className="animate-spin" />}Save and
            continue
          </Button>
        </div>
      </AlertDialogContent>
    </AlertDialog>
  );
}
