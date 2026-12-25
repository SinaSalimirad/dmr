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
import { useActiveWell } from "@/providers/active-well";
export type SavedSections = Awaited<ReturnType<typeof readSections>>;

export const localDraftQuery = (wellId: string) =>
  queryOptions({
    queryKey: ["wellbore-local-draft", wellId],
    enabled: typeof window !== "undefined",
    retry: false,
    queryFn: () => {
      const draft = localStorage.getItem(`dmr:wellbore:draft:v1:${wellId}`);
      return draft ? storedSections.parse(JSON.parse(draft)) : [];
    },
  });

export async function readSections(wellId: string, signal: AbortSignal) {
  const { data, error } = await api
    .wells({ wellId })
    .wellbore.get({ fetch: { signal } });
  if (error)
    throw new Error(
      error.status === 404
        ? "Well not found. Select another well."
        : "Unable to load sections. Check the API connection.",
    );
  return parseSections(data);
}

export const sectionsQuery = (wellId: string) =>
  queryOptions({
    queryKey: ["wellbore", wellId],
    queryFn: ({ signal }) => readSections(wellId, signal),
  });

function parseSections(
  rows: NonNullable<
    Awaited<ReturnType<ReturnType<typeof api.wells>["wellbore"]["get"]>>["data"]
  >,
) {
  const versions: Record<string, number> = {};
  const positions: Record<string, number | null> = {};
  const sections: Section[] = rows.map(
    ({ updated_at, created_at, well_id, sort_order, ...section }) => {
      positions[section.id] = sort_order;
      versions[section.id] = new Date(updated_at).getTime();
      return section;
    },
  );
  return { sections, versions, positions };
}

export class SectionConflictError extends Error {}

export class SectionValidationError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super("Check the highlighted sections.");
  }
}

export function useSaveSections() {
  const { wellId } = useActiveWell();
  const queryKey = sectionsQuery(wellId).queryKey;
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
          before.positions[id] === index &&
          JSON.stringify(original) === JSON.stringify(rows[index])
        )
          return [];
        indexes.push(index);
        return [
          {
            id,
            version: before.versions[id],
            sort_order: index,
            ...wellbore.parse(fields),
          },
        ];
      });
      const deleted = Array.from(originals.keys(), (id) => ({
        id,
        version: before.versions[id],
      }));
      if (!sections.length && !deleted.length) return before;
      const { data, error } = sections.length
        ? await api.wells({ wellId }).wellbore.patch({ sections, deleted })
        : await api.wells({ wellId }).wellbore.delete({ deleted });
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
      return parseSections(data);
    },
    onError: (error) => {
      if (error instanceof SectionConflictError)
        return client.invalidateQueries({ queryKey });
    },
    onSuccess: async (saved) => {
      await client.cancelQueries({ queryKey });
      client.setQueryData(queryKey, saved);
      await client.invalidateQueries({ queryKey: ["hydraulics", wellId] });
    },
  });
}
