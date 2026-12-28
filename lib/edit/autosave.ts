import type { SaveResult } from "./actions";

export type Status =
  | { kind: "idle" | "dirty" | "saving" | "conflict" }
  | { kind: "saved"; at: string }
  | { kind: "error"; message: string; conflict: boolean };
type Save = (data: unknown, etag: string | null, force: boolean) => Promise<SaveResult>;

/**
 * A rejected action is a network failure or an ended session (requireEditor throws, and production hides the
 * message), so the words cover both and keep the way out in reach: the changes stay in this tab.
 */
export const NO_ANSWER =
  "the server didn't answer, or you were signed out. Your changes are still here: check you're signed in (in another tab), then save again.";

/**
 * Saves `delay` ms after the last change, or now on request. One save at a time; a change made during a save gets its
 * own save after it. A failed save waits for the next change or Cmd/Ctrl-S: retrying on a timer only repeats it.
 * After a conflict nothing saves until the person picks: reload, or save(true) to keep theirs.
 */
export function createAutosave(initial: unknown, etag: string | null, send: Save, onStatus: (s: Status) => void, delay = 2000) {
  let latest = initial;
  let saved = JSON.stringify(initial);
  let savedAt: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let busy = false;
  let conflict = false;
  let dirty = false;
  let stopped = false;
  let idle: Promise<void> = Promise.resolve();

  const schedule = () => {
    clearTimeout(timer);
    if (!conflict && !stopped) timer = setTimeout(save, delay);
  };
  const settle = () => onStatus(savedAt ? { kind: "saved", at: savedAt } : { kind: "idle" });

  let inflight: Promise<void> = Promise.resolve();
  function save(force = false): Promise<void> {
    if (busy) return inflight;
    inflight = run(force);
    return inflight;
  }

  async function run(force: boolean): Promise<void> {
    clearTimeout(timer);
    const body = JSON.stringify(latest);
    if (stopped || busy || (conflict && !force)) return;
    if (!force && body === saved) {
      // Changed and changed back: nothing to save after all.
      if (dirty) {
        dirty = false;
        settle();
      }
      return;
    }
    busy = true;
    dirty = false;
    let release = () => {};
    idle = new Promise((resolve) => (release = resolve));
    onStatus({ kind: "saving" });
    let failed = false;
    try {
      const result = await send(latest, etag, force);
      if (result.ok) {
        [etag, saved, savedAt, conflict] = [result.etag, body, result.savedAt, false];
      } else if ("conflict" in result) {
        conflict = true;
        onStatus({ kind: "conflict" });
      } else {
        failed = true;
        onStatus({ kind: "error", message: result.error, conflict });
      }
    } catch {
      failed = true;
      onStatus({ kind: "error", message: NO_ANSWER, conflict });
    } finally {
      busy = false;
      release();
    }
    if (failed || conflict) return;
    // Changed while saving: say so rather than "Saved", and save that too.
    if (JSON.stringify(latest) === saved) return settle();
    dirty = true;
    onStatus({ kind: "dirty" });
    schedule();
  }

  return {
    change(next: unknown) {
      latest = next;
      if (conflict || stopped) return;
      // Said once, not per keystroke: role="status" announces every change of text.
      if (!dirty && !busy && JSON.stringify(next) !== saved) {
        dirty = true;
        onStatus({ kind: "dirty" });
      }
      schedule();
    },
    /**
     * What's on screen moved because the site did (a publish that took home's eye for this study along), not because
     * of an edit: nothing to save and nothing to say. Edits still unsaved are saved as any change is.
     */
    adopt(next: unknown) {
      if (JSON.stringify(latest) !== saved) return this.change(next);
      latest = next;
      saved = JSON.stringify(next);
    },
    save,
    /** The etag of the draft as this tab last saw it. */
    etag: () => etag,
    /** The draft was published and deleted: the next save starts a new one (ifAbsent). */
    forget() {
      etag = null;
    },
    /** The stored draft must be saved again, unchanged: its baseSha moved (a publish that couldn't delete it). */
    restamp() {
      saved = "";
    },
    /** Changes on screen that the stored draft doesn't have yet (a save in flight counts). */
    unsaved: () => busy || JSON.stringify(latest) !== saved,
    /**
     * No more saves, e.g. before the draft is deleted. Resolves once a save already out has landed, so etag() then
     * names the draft as stored, not the one before that save.
     */
    stop(): Promise<void> {
      stopped = true;
      clearTimeout(timer);
      return idle;
    },
    /** Saves again after stop(), e.g. when the delete didn't happen. */
    start() {
      stopped = false;
      // An open conflict keeps its choice on screen: nothing saves until the person picks.
      if (conflict || JSON.stringify(latest) === saved) return;
      // Changes made while stopped weren't announced: say so now, once.
      if (!dirty) onStatus({ kind: "dirty" });
      dirty = true;
      schedule();
    },
  };
}
