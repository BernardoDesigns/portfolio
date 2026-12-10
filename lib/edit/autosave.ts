import type { SaveResult } from "./actions";

export type Status = { kind: "idle" | "saving" | "conflict" } | { kind: "saved"; at: string } | { kind: "error"; message: string };
type Save = (data: unknown, etag: string | null, force: boolean) => Promise<SaveResult>;

/**
 * Saves `delay` ms after the last change, or now on request. One save at a time; changes made during a save get
 * their own after it. After a conflict nothing saves until the person picks: reload, or save(true) to keep theirs.
 */
export function createAutosave(initial: unknown, etag: string | null, send: Save, onStatus: (s: Status) => void, delay = 2000) {
  let latest = initial;
  let saved = JSON.stringify(initial);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let conflict = false;

  async function save(force = false): Promise<void> {
    clearTimeout(timer);
    const body = JSON.stringify(latest);
    if (busy || (conflict && !force) || (!force && body === saved)) return;
    busy = true;
    onStatus({ kind: "saving" });
    try {
      const result = await send(latest, etag, force);
      if (result.ok) {
        [etag, saved, conflict] = [result.etag, body, false];
        onStatus({ kind: "saved", at: result.savedAt });
      } else if ("conflict" in result) {
        conflict = true;
        onStatus({ kind: "conflict" });
      } else onStatus({ kind: "error", message: result.error });
    } catch {
      onStatus({ kind: "error", message: "the server didn't answer. Your changes are still here; try again." });
    } finally {
      busy = false;
    }
    if (!conflict && JSON.stringify(latest) !== saved) timer = setTimeout(save, delay);
  }

  return {
    change(next: unknown) {
      latest = next;
      clearTimeout(timer);
      if (!conflict) timer = setTimeout(save, delay);
    },
    save,
  };
}
