import type { HydraulicRequest } from "@dmr/validations";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useActiveWell } from "@/providers/active-well";

export async function loadEquipment(wellId: string, date: string) {
  const { data, error } = await api
    .wells({ wellId })
    .hydraulics.get({ query: { date } });
  if (error?.status === 404) throw Error("Well not found.");
  if (error)
    throw Error("Cannot load hydraulics. Check the API, database and well.");
  return data;
}
export type Day = Awaited<ReturnType<typeof loadEquipment>>;
export function useEquipment(date: string) {
  const { wellId } = useActiveWell();
  return useQuery({
    queryKey: ["hydraulics", wellId, date],
    enabled: !!wellId && !!date,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
    queryFn: () => loadEquipment(wellId, date),
  });
}
export class HydraulicConflict extends Error {}
export function useSaveHydraulics(day: Day) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: HydraulicRequest["change"]) => {
      const { data, error } = await api
        .wells({ wellId: day.wellId })
        .hydraulics.patch({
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
      const queryKey = ["hydraulics", day.wellId, day.date];
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, next);
    },
  });
}
