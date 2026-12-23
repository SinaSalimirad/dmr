import { mudDate } from "@dmr/validations/mud";
import {
  adjacentDate,
  initialDate,
  localDate,
  persistDate,
} from "./report-date";

export type DateGuard = { busy: boolean } & (
  | { dirty?: false }
  | {
      dirty: boolean;
      discard: () => void;
      save: () => Promise<boolean>;
    }
);
const empty = { date: "", pending: "", saving: false, busy: false };

export function createReportDateStore(
  persist = persistDate,
  commitCell?: () => void,
) {
  let state = empty;
  // Each report route has one active editor. Read its latest callbacks at decision time.
  let guard: DateGuard | undefined;
  const listeners = new Set<() => void>();
  function update(patch: Partial<typeof state>) {
    state = { ...state, ...patch };
    for (const notify of listeners) notify();
  }
  function apply(date: string) {
    persist(date);
    update({ date, pending: "", saving: false });
  }
  function request(date: string) {
    if (
      !state.date ||
      state.busy ||
      state.pending ||
      state.date === date ||
      !mudDate.safeParse(date).success
    )
      return;
    commitCell?.();
    if (guard?.dirty) update({ pending: date });
    else apply(date);
  }
  async function resolve(action: "cancel" | "discard" | "save") {
    const target = state.pending;
    if (!target || state.saving || state.busy) return;
    if (action === "cancel" || !guard?.dirty) {
      update({ pending: "" });
      return;
    }
    if (action === "discard") {
      guard.discard();
      apply(target);
      return;
    }
    update({ saving: true });
    try {
      if (await guard.save()) apply(target);
    } finally {
      // Validation and mutation failures are displayed by the original editor.
      if (state.saving) update({ saving: false, pending: "" });
    }
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    snapshot: () => state,
    serverSnapshot: () => empty,
    initialize() {
      if (!state.date) apply(initialDate());
    },
    setGuard(next?: DateGuard) {
      guard = next;
      const busy = !!next?.busy;
      if (state.busy !== busy) update({ busy });
      if (!next && state.pending && !state.saving) update({ pending: "" });
    },
    request,
    shift(step: -1 | 1) {
      if (state.date) request(adjacentDate(state.date, step));
    },
    today() {
      request(localDate());
    },
    resolve,
  };
}
