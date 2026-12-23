"use client";
import { type ReactNode, useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { UnsavedChangesDialog } from "@/components/common/unsaved-changes-dialog";
import { ReportDateContext } from "@/hooks/use-report-date";
import { createReportDateStore } from "@/lib/report-date-store";

// A programmatic date change may arrive before the spreadsheet input blurs.
function commitCell() {
  const input = document.activeElement;
  if (input instanceof HTMLInputElement && input.closest("td[data-col]"))
    flushSync(() => input.blur());
}
export function ReportDateProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => createReportDateStore(undefined, commitCell));
  useEffect(() => store.initialize(), [store]);
  return (
    <ReportDateContext.Provider value={store}>
      {children}
      <UnsavedChangesDialog />
    </ReportDateContext.Provider>
  );
}
