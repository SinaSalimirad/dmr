"use client";
import {
  createContext,
  useContext,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
import type { createReportDateStore, DateGuard } from "@/lib/report-date-store";

export const ReportDateContext = createContext<ReturnType<
  typeof createReportDateStore
> | null>(null);
function useStore() {
  const store = useContext(ReportDateContext);
  if (!store) throw Error("ReportDateProvider is required.");
  return store;
}
export function useReportDateState() {
  const store = useStore();
  const state = useSyncExternalStore(
    store.subscribe,
    store.snapshot,
    store.serverSnapshot,
  );
  const { request, requestWell, shift, today, resolve } = store;
  return { ...state, request, requestWell, shift, today, resolve };
}
export function useReportDate() {
  const { date, request } = useReportDateState();
  return [date, request] as const;
}
export function useReportDateGuard(guard: DateGuard) {
  const store = useStore();
  useLayoutEffect(() => {
    store.setGuard(guard);
  });
  useLayoutEffect(() => () => store.setGuard(), [store]);
}
