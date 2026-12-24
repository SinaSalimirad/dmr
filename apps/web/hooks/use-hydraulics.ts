import type { HydraulicRequest } from "@dmr/validations";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api";

async function load(date: string) {
  const { data, error } = await api.hydraulics.get({ query: { date } });
  if (error?.status === 422 && error.value?.message === "Well not found.")
    throw Error("Well not found.");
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
export class HydraulicConflict extends Error {}
export function useSaveHydraulics(day: Day) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: HydraulicRequest["change"]) => {
      const { data, error } = await api.hydraulics.patch({
        date: day.date,
        revision: day.revision,
        change,
      });
      if (error?.status === 409)
        throw new HydraulicConflict("Data changed. Discard edits and reload.");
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
    },
  });
}
