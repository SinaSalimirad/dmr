import { type Section, wellboreSchema } from "@dmr/validations/wellbore";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import {
  DuplicateSectionError,
  SectionValidationError,
  useCreateSections,
} from "./queries";

const defaults: { sections: Section[] } = { sections: [] };

function focusFirstError() {
  requestAnimationFrame(() =>
    document
      .querySelector<HTMLElement>('#wellbore-sections [aria-invalid="true"]')
      ?.focus(),
  );
}

export function useWellboreForm(onReset: () => void) {
  const [notice, setNotice] = useState("");
  const create = useCreateSections();
  const form = useForm({
    defaultValues: defaults,
    listeners: { onChange: () => setNotice("") },
    validators: { onBlur: wellboreSchema },
    onSubmitInvalid: focusFirstError,
    onSubmit: async ({ value, formApi }) => {
      if (!value.sections.length) return;
      setNotice("");
      try {
        await create.mutateAsync(value.sections);
        formApi.reset();
        onReset();
        setNotice("Sections saved.");
      } catch (error) {
        if (error instanceof DuplicateSectionError) {
          setNotice(error.message);
          return;
        }
        if (!(error instanceof SectionValidationError)) {
          setNotice(
            "Save failed. Your new sections are still here. Check the connection and saved rows.",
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

  function loadDraft(rows: Section[]) {
    form.setFieldValue("sections", rows);
    void form.validate("blur");
  }
  function discard() {
    form.reset();
    setNotice("");
    onReset();
  }
  return { form, notice, discard, loadDraft };
}
export type WellboreForm = ReturnType<typeof useWellboreForm>["form"];
