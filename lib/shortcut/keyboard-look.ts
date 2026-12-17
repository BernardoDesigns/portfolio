/**
 * A focus look is drawn only while the keyboard is in use (Bernardo, Dec 15 and 17 2026), on every page, public or edit.
 * The page is marked (data-keys-idle on <html>) from the moment it is up and again after every press; a key that moves
 * or acts takes the mark off. Script may move focus into what opens or loads, but only keyboard use draws where it is.
 * The browser's own :focus-visible isn't enough: a control focused by a click starts to match on the next key of any
 * kind, so a bare Shift (the screenshot shortcut) drew a ring on a link nobody had reached by keyboard. The stylesheet's
 * focus looks wait for the mark to go; a text field's line and caret do not.
 *
 * Every public page ships this with the edit shortcut, so it imports nothing.
 */

/** The keys that move or act from the keyboard. Any other key, a bare Shift or a shortcut, says nothing about where focus is. */
const NAVIGATES = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " ", "Escape"]);
export const KEYS_IDLE = "data-keys-idle";

/** A place where keys type: there Space, Enter and the arrows write or move the caret, and say nothing about where focus is. */
const TYPES = 'textarea, input:not([type="range"], [type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="reset"]), [contenteditable]:not([contenteditable="false"])';
const typing = (target: unknown) => typeof (target as Element | null)?.matches === "function" && (target as Element).matches(TYPES);

/** Whether a key press is keyboard use that should show where focus is. Tab always is; Esc and the rest not as a shortcut, and only Esc while typing. */
export const navigates = (event: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey"> & { target?: unknown }) =>
  event.key === "Tab" ||
  (NAVIGATES.has(event.key) && !event.metaKey && !event.ctrlKey && (event.key === "Escape" || !typing(event.target)));

/** How many parts of each document asked for the mark: the first sets it up, and it goes with the last. */
const watched = new WeakMap<Document, { count: number; stop: () => void }>();

/**
 * Marks `doc` idle and keeps the mark true to the last input. Returns the way to stop. Asked twice for one document (the
 * root layout and an editor, or two parts of an editor) it listens once.
 */
export function watchKeyboardLook(doc: Document): () => void {
  let entry = watched.get(doc);
  if (!entry) {
    const mark = (idle: boolean) => doc.documentElement.toggleAttribute(KEYS_IDLE, idle);
    const press = () => mark(true);
    const key = (event: KeyboardEvent) => void (navigates(event) && mark(false));
    mark(true);
    doc.addEventListener("pointerdown", press, true);
    doc.addEventListener("keydown", key, true);
    entry = {
      count: 0,
      stop: () => {
        doc.removeEventListener("pointerdown", press, true);
        doc.removeEventListener("keydown", key, true);
        mark(false);
        watched.delete(doc);
      },
    };
    watched.set(doc, entry);
  }
  const mine = entry;
  mine.count++;
  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    if (--mine.count === 0) mine.stop();
  };
}
