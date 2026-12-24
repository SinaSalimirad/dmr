import type { MudChange } from "@dmr/validations/mud";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

import { isConflict } from "../_lib/readings";
export class RevisionConflict extends Error {}
async function load(date: string) {
  const { data, error } = await api.mud.get({ query: { date } });
  if (error)
    throw new Error(
      "Unable to load mud data. Check the API, database and seed well.",
    );
  return data;
}

export type MudData = Awaited<ReturnType<typeof load>>;

export function useMudPits(date: string) {
  return useQuery({
    queryKey: ["mud", date],
    queryFn: () => load(date),
    enabled: !!date,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });
}

export function useSaveMudPits(
  data: MudData,
  onSaved: (next: MudData) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (change: MudChange) => {
      const result = await api.mud.patch({
        change,
        date: data.date,
        revision: data.revision,
      });
      if (result.error) {
        const v = result.error.value;
        const message =
          typeof v === "object" && v && "message" in v
            ? String(v.message)
            : "Save failed. Check your connection and readings.";
        if (isConflict(result.error.status, message))
          throw new RevisionConflict(
            "These readings were changed elsewhere. Reload the latest version before saving.",
          );
        throw new Error(message);
      }
      return result.data;
    },
    onSuccess: async (next, change) => {
      await client.cancelQueries({ queryKey: ["mud", data.date] });
      client.setQueryData(["mud", data.date], next);
      onSaved(next);
      // Daily readings affect one report. Tank and system definitions are well-wide.
      if (change.action === "daily") {
        await client.invalidateQueries({ queryKey: ["hydraulics", data.date] });
      } else {
        await client.invalidateQueries({
          queryKey: ["mud"],
          predicate: (q) => q.queryKey[1] !== data.date,
        });
      }
    },
  });
}
