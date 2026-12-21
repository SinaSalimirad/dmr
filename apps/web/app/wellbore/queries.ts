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
import { api } from "@/utils/api";

export const localDraftQuery = queryOptions({
  queryKey: ["wellbore-local-draft"],
  enabled: typeof window !== "undefined",
  retry: false,
  queryFn: () => {
    const draft = localStorage.getItem("dmr:wellbore:draft:v1");
    return draft ? storedSections.parse(JSON.parse(draft)) : [];
  },
});

export const sectionsQuery = queryOptions({
  queryKey: ["wellbore"],
  queryFn: async ({ signal }) => {
    const { data, error } = await api.wellbore.get({ fetch: { signal } });
    if (error) throw new Error("Unable to load sections.");
    return data;
  },
});

export class DuplicateSectionError extends Error {}

export class SectionValidationError extends Error {
  constructor(readonly issues: { path: string; message: string }[]) {
    super("Check the highlighted sections.");
  }
}

export function useCreateSections() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (sections: Section[]) => {
      const { data, error } = await api.wellbore.post({
        sections: sections.map(({ id, ...fields }) => ({
          id,
          ...wellbore.parse(fields),
        })),
      });
      if (error) {
        const result = wellboreValidationError.safeParse(error.value);
        if (result.success)
          throw new SectionValidationError(result.data.issues);
        if (error.status === 409)
          throw new DuplicateSectionError(
            "A section already exists. Check the saved rows.",
          );
        throw new Error("Could not save sections.");
      }
      return data;
    },
    onError: (error) => {
      if (error instanceof DuplicateSectionError) {
        return client.invalidateQueries({
          queryKey: sectionsQuery.queryKey,
        });
      }
    },
    onSuccess: (created) => {
      const queryKey = sectionsQuery.queryKey;
      client.setQueryData(queryKey, (prev) => [...(prev ?? []), ...created]);
      return client.invalidateQueries({ queryKey });
    },
  });
}
