"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, Fragment, type ReactNode, useContext } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useReportDateState } from "@/hooks/use-report-date";
import { api } from "@/lib/api";

async function listWells() {
  const result = await api.wells.get();
  if (result.error) throw Error("Unable to load wells.");
  return result.data;
}
export const wellsQuery = { queryKey: ["wells"], queryFn: listWells };
function useSelection() {
  const query = useQuery(wellsQuery);
  const { wellId, requestWell, busy, pending } = useReportDateState();
  const wells = query.data ?? [];
  const active = wells.find((w) => w.id === wellId);
  return {
    query,
    wells,
    wellId: active?.id ?? "",
    select: requestWell,
    locked: busy || !!pending,
  };
}
const ActiveWell = createContext<ReturnType<typeof useSelection> | null>(null);
export function ActiveWellProvider({ children }: { children: ReactNode }) {
  const value = useSelection();
  return <ActiveWell.Provider value={value}>{children}</ActiveWell.Provider>;
}
export function useActiveWell() {
  const value = useContext(ActiveWell);
  if (!value) throw Error("ActiveWellProvider is required.");
  return value;
}
export function WellSelector() {
  const { wells, wellId, select, locked } = useActiveWell();
  return (
    <div className="flex items-center gap-2 text-sm sm:mr-3">
      <select
        className="h-8 max-w-36 rounded-md border bg-background px-2 sm:max-w-52"
        aria-label="Active well"
        value={wellId}
        disabled={locked || !wells.length}
        onChange={(event) => select(event.target.value)}
      >
        <option value="" disabled>
          Select well
        </option>
        {wells.map((w) => (
          <option key={w.id} value={w.id}>
            {w.name} · {w.id.slice(0, 8)}
          </option>
        ))}
      </select>
      <Link href="/wells" className="text-primary hover:underline">
        {wells.length ? "Manage wells" : "Create well"}
      </Link>
    </div>
  );
}
export function WellWorkspace({ children }: { children: ReactNode }) {
  const path = usePathname();
  const { query, wells, wellId } = useActiveWell();
  if (!query.data) {
    if (query.error || query.isPaused)
      return (
        <div role="alert" className="space-x-3 p-6">
          Unable to load wells.{" "}
          <Button onClick={() => query.refetch()}>Retry</Button>
        </div>
      );
    return <output className="block p-6">Loading wells…</output>;
  }
  if (path === "/wells") return children;
  if (!wellId)
    return (
      <section className="mx-auto max-w-lg space-y-4 p-8">
        <h1 className="text-xl font-semibold">
          {wells.length
            ? "Select a well to continue"
            : "Create your first well"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Choose a well to open its geometry, equipment and daily measurements.
        </p>
        <Link href="/wells" className={buttonVariants()}>
          {wells.length ? "Choose well" : "Create well"}
        </Link>
      </section>
    );
  return <Fragment key={wellId}>{children}</Fragment>;
}
