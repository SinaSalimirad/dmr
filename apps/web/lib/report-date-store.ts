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
const empty = {
  wellId: "",
  switchingWell: false,
  date: "",
  pending: "",
  saving: false,
  busy: false,
};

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
  function selectWell(wellId: string) {
    try {
      sessionStorage.setItem("dmr:well", wellId);
    } catch {
      // Keep the in-memory selection when storage is blocked.
    }
    update({ wellId, pending: "", switchingWell: false, saving: false });
  }
  function requestWell(wellId: string) {
    if (!wellId || state.busy || state.pending || state.wellId === wellId)
      return;
    commitCell?.();
    if (guard?.dirty) update({ pending: wellId, switchingWell: true });
    else selectWell(wellId);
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
    const finish = state.switchingWell ? selectWell : apply;
    if (!target || state.saving || state.busy) return;
    if (action === "cancel" || !guard?.dirty) {
      update({ pending: "", switchingWell: false });
      return;
    }
    if (action === "discard") {
      guard.discard();
      finish(target);
      return;
    }
    update({ saving: true });
    try {
      if (await guard.save()) finish(target);
    } finally {
      // Validation and mutation failures are displayed by the original editor.
      if (state.saving)
        update({ saving: false, pending: "", switchingWell: false });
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
      if (state.date) return;
      try {
        const saved = sessionStorage.getItem("dmr:well");
        if (saved) update({ wellId: saved });
      } catch {
        // Storage is optional.
      }
      apply(initialDate());
    },
    setGuard(next?: DateGuard) {
      guard = next;
      const busy = !!next?.busy;
      if (state.busy !== busy) update({ busy });
      if (!next && state.pending && !state.saving)
        update({ pending: "", switchingWell: false });
    },
    requestWell,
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
