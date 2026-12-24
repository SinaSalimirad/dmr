import { useEffect } from "react";

// Editors without a retained draft must confirm before a client-side navigation.
export function useEditNavigation(dirty: boolean, busy: boolean) {
  useEffect(() => {
    if (!dirty && !busy) return;
    function guard(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      )
        return;
      const link =
        event.target instanceof Element ? event.target.closest("a") : null;
      if (
        !link ||
        link.target === "_blank" ||
        link.hasAttribute("download") ||
        link.href === location.href
      )
        return;
      if (busy || !confirm("Discard unsaved edits?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, [dirty, busy]);
}
