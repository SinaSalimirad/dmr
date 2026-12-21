import { type Section, wellboreSchema } from "@dmr/validations/wellbore";
import { useForm } from "@tanstack/react-form";
import { useEffect, useState } from "react";
import {
  type SavedSections,
  SectionConflictError,
  SectionValidationError,
  useSaveSections,
} from "./queries";

const empty: SavedSections = { sections: [], versions: {} };

function focusFirstError() {
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>('#wellbore-sections [aria-invalid="true"]')
      ?.focus(),
  );
}

export function useWellboreForm(
  saved: SavedSections | undefined,
  onReset: () => void,
) {
  const [notice, setNotice] = useState("");
  const save = useSaveSections();
  const [baseline, setBaseline] = useState(saved ?? empty);
  const form = useForm({
    defaultValues: { sections: baseline.sections },
    listeners: { onChange: () => setNotice("") },
    validators: { onBlur: wellboreSchema },
    onSubmitInvalid: focusFirstError,
    onSubmit: async ({ value, formApi }) => {
      setNotice("");
      try {
        const next = await save.mutateAsync({
          before: baseline,
          rows: value.sections,
        });
        setBaseline(next);
        formApi.reset({ sections: next.sections });
        onReset();
        setNotice("Sections saved.");
      } catch (error) {
        if (error instanceof SectionConflictError) {
          setNotice(error.message);
          return;
        }
        if (!(error instanceof SectionValidationError)) {
          setNotice(
            "Save failed. Your changes are still here. Check the connection and saved rows.",
          );
          return;
        }
        const fields: Record<string, { message: string }[]> = {};
        let summary: string | undefined;
        for (const { path, message } of error.issues) {
          const cell = /^sections\.(\d+)\.(\w+)$/.exec(path);
          if (!cell || cell[2] === "id") {
            summary ??= message;
            continue;
          }
          const name = `sections[${cell[1]}].${cell[2]}`;
          fields[name] ??= [];
          fields[name].push({ message });
        }
        formApi.setErrorMap({ onBlur: { fields } });
        setNotice(
          summary ?? "Server validation failed. Check the highlighted cells.",
        );
        focusFirstError();
      }
    },
  });

  useEffect(() => {
    if (
      saved &&
      saved !== baseline &&
      form.state.isDefaultValue &&
      !form.state.isSubmitting
    ) {
      setBaseline(saved);
      form.reset({ sections: saved.sections });
    }
  }, [saved, baseline, form]);

  function loadDraft(rows: Section[]) {
    form.setFieldValue("sections", [...baseline.sections, ...rows]);
    void form.validate("blur");
  }
  function discard() {
    const latest = saved ?? baseline;
    setBaseline(latest);
    form.reset({ sections: latest.sections });
    setNotice("");
    onReset();
  }
  return { form, notice, discard, loadDraft, baseline };
}
export type WellboreForm = ReturnType<typeof useWellboreForm>["form"];
