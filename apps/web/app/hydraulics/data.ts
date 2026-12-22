import type { HydraulicRequest } from "@dmr/validations";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/utils/api";
export function useReportDate() {
  const [date, set] = useState("");
  useEffect(() => {
    const d = new Date();
    set(
      sessionStorage.getItem("dmr:report-date") ||
        new Date(d.getTime() - d.getTimezoneOffset() * 60000)
          .toISOString()
          .slice(0, 10),
    );
  }, []);
  return [
    date,
    (value: string) => {
      if (value) {
        sessionStorage.setItem("dmr:report-date", value);
        set(value);
      }
    },
  ] as const;
}
async function load(date: string) {
  const { data, error } = await api.hydraulics.get({ query: { date } });
  if (error)
    throw Error("Cannot load hydraulics. Check the API, database and well.");
  return data;
}
export type Day = Awaited<ReturnType<typeof load>>;
export function useEquipment(date: string) {
  return useQuery({
    queryKey: ["hydraulics", date],
    enabled: !!date,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    queryFn: () => load(date),
  });
}
export function useSave(day: Day) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: HydraulicRequest["change"]) => {
      const { data, error } = await api.hydraulics.patch({
        date: day.date,
        revision: day.revision,
        change,
      });
      if (error)
        throw Error(
          error.value &&
            typeof error.value === "object" &&
            "message" in error.value
            ? String(error.value.message)
            : "Save failed.",
        );
      return data;
    },
    onSuccess: async (next) => {
      const queryKey = ["hydraulics", day.date];
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, next);
      await client.invalidateQueries({ queryKey: ["mud", day.date] });
    },
  });
}
