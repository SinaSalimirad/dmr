import { api } from "@/utils/api";
export async function load(date: string) {
  const { data, error } = await api.mud.get({ query: { date } });
  if (error)
    throw new Error(
      "Unable to load mud data. Check the API, database and seed well.",
    );
  return data;
}
