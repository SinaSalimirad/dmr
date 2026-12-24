import { wellboreSchema } from "@dmr/validations/wellbore";
import { useForm } from "@tanstack/react-form";
import { useEffect, useRef, useState } from "react";
import {
  type SavedSections,
  SectionConflictError,
  SectionValidationError,
  useSaveSections,
} from "./use-sections";

const empty: SavedSections = { sections: [], versions: {}, positions: {} };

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
  const [serverErrors, setServerErrors] = useState(new Map<string, string>());
  const editing = useRef(false);
  const save = useSaveSections();
  const [baseline, setBaseline] = useState(saved ?? empty);
  const form = useForm({
    defaultValues: { sections: baseline.sections },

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
        const fields = new Map<string, string>();
        let summary: string | undefined;
        for (const { path, message } of error.issues) {
          const cell = /^sections\.(\d+)\.(\w+)$/.exec(path);
          if (!cell || cell[2] === "id") {
            summary ??= message;
            continue;
          }
          const row = value.sections[Number(cell[1])];
          if (row) fields.set(row.id + cell[2], message);
        }
        setServerErrors(fields);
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
      !editing.current &&
      saved !== baseline &&
      form.state.isDefaultValue &&
      !form.state.isSubmitting
    ) {
      setBaseline(saved);
      form.reset({ sections: saved.sections });
      onReset();
    }
  }, [saved, baseline, form, onReset]);

  function clearFeedback() {
    setServerErrors(new Map());
    if (!(save.error instanceof SectionConflictError)) setNotice("");
  }
  function discard() {
    const latest = saved ?? baseline;
    setBaseline(latest);
    form.reset({ sections: latest.sections });
    setNotice("");
    setServerErrors(new Map());
    onReset();
  }
  return {
    editing,
    form,
    notice,
    discard,
    clearFeedback,
    serverErrors,
    baseline,
  };
}
