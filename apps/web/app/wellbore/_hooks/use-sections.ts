import {
  type Section,
  storedSections,
  wellbore,
  wellboreValidationError,
} from "@dmr/validations/wellbore";
import {
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { api } from "@/lib/api";
export type SavedSections = Awaited<ReturnType<typeof readSections>>;

export const localDraftQuery = queryOptions({
  queryKey: ["wellbore-local-draft"],
  enabled: typeof window !== "undefined",
  retry: false,
  queryFn: () => {
    const draft = localStorage.getItem("dmr:wellbore:draft:v1");
    return draft ? storedSections.parse(JSON.parse(draft)) : [];
  },
});

export async function readSections({ signal }: { signal: AbortSignal }) {
  const { data, error } = await api.wellbore.get({ fetch: { signal } });
  if (error)
    throw new Error(
      error.status === 404
        ? "The configured well was not found. Check the API well and database settings."
        : "Unable to load sections. Check the API connection.",
    );
  return snapshot(data);
}

export const sectionsQuery = queryOptions({
  queryKey: ["wellbore"],
  queryFn: readSections,
});

function snapshot(
  rows: NonNullable<Awaited<ReturnType<typeof api.wellbore.get>>["data"]>,
) {
  const versions: Record<string, number> = {};
  const sections: Section[] = rows.map(
    ({ updated_at, created_at, well_id, ...section }) => {
      versions[section.id] = new Date(updated_at).getTime();
      return section;
    },
  );
  return { sections, versions };
}

export class SectionConflictError extends Error {}

export class SectionValidationError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super("Check the highlighted sections.");
  }
}

export function useSaveSections() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      before,
      rows,
    }: {
      before: SavedSections;
      rows: Section[];
    }) => {
      const originals = new Map(before.sections.map((row) => [row.id, row]));
      const indexes: number[] = [];
      const sections = rows.flatMap(({ id, ...fields }, index) => {
        const original = originals.get(id);
        originals.delete(id);
        if (
          original &&
          JSON.stringify(original) === JSON.stringify(rows[index])
        )
          return [];
        indexes.push(index);
        return [
          { id, version: before.versions[id], ...wellbore.parse(fields) },
        ];
      });
      const deleted = Array.from(originals.keys(), (id) => ({
        id,
        version: before.versions[id],
      }));
      if (!sections.length && !deleted.length) return before;
      const { data, error } = sections.length
        ? await api.wellbore.patch({ sections, deleted })
        : await api.wellbore.delete({ deleted });
      if (error) {
        if (error.status === 409)
          throw new SectionConflictError(
            "Saved data changed. Discard to load the latest version.",
          );
        const result = wellboreValidationError.safeParse(error.value);
        if (result.success)
          throw new SectionValidationError(
            result.data.issues.map((issue) => ({
              ...issue,
              path: issue.path.replace(
                /^sections\.(\d+)\./,
                (_, i) => `sections.${indexes[Number(i)]}.`,
              ),
            })),
          );
        throw new Error("Could not save sections.");
      }
      return snapshot(data);
    },
    onError: (error) => {
      if (error instanceof SectionConflictError)
        return client.invalidateQueries({ queryKey: sectionsQuery.queryKey });
    },
    onSuccess: async (saved) => {
      await client.cancelQueries({ queryKey: sectionsQuery.queryKey });
      client.setQueryData(sectionsQuery.queryKey, saved);
      await client.invalidateQueries({ queryKey: ["hydraulics"] });
    },
  });
}
