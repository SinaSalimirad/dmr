import { type RefObject, useEffect, useEffectEvent } from "react";

// Blur commits the input. Read the resulting editor state before saving.
export function useGridShortcuts({
  editing,
  busy,
  dirty,
  save,
  undo,
  blocked = false,
}: {
  editing: RefObject<boolean>;
  busy: boolean;
  dirty: boolean;
  save: () => Promise<unknown>;
  undo?: (redo: boolean) => void;
  blocked?: boolean;
}) {
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (
      blocked ||
      event.defaultPrevented ||
      !(event.ctrlKey || event.metaKey) ||
      document.querySelector(
        'dialog[open],[role="dialog"],[role="alertdialog"]',
      )
    )
      return;
    const key = event.key.toLowerCase();
    if (key === "s") {
      event.preventDefault();
      if (busy) return;
      if (editing.current && document.activeElement instanceof HTMLElement)
        document.activeElement.blur();
      queueMicrotask(submit);
    } else if (
      undo &&
      key === "z" &&
      !editing.current &&
      !busy &&
      !(event.target instanceof HTMLInputElement)
    ) {
      event.preventDefault();
      undo(event.shiftKey);
    }
  });
  const submit = useEffectEvent(() => {
    if (!busy && !blocked) void save();
  });
  const warn = useEffectEvent((event: BeforeUnloadEvent) => {
    if (dirty || busy || editing.current) {
      event.preventDefault();
      event.returnValue = true;
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", warn);
    };
  }, []);
}
