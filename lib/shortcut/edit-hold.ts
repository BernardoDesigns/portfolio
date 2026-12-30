import { createDoor } from "@/components/oopsie/door";

/**
 * The way into the editor from a case study page on a phone (Bernardo, Dec 30, 2026: "a long press anywhere on the page
 * will use the same animation that holding the scroll button does on the home page"). A finger held still anywhere on
 * the page fills home's pink ring around itself, with home's numbers (the Under Construction page's door, reused), and
 * then `open` runs.
 *
 * Only in a browser that has opened the editor before. A long press on text or on an image is how a phone selects words
 * and saves pictures, and the hold has to take those away for the ring to be seen. A visitor's phone has never opened
 * the editor: there this does nothing, the page keeps its long press, and nothing on it hints at the editor.
 */

/** A case study page, by its path. */
export const isStudyPath = (pathname: string) => /^\/work\/[a-z0-9-]+\/?$/.test(pathname);

/**
 * Whether the hold is armed here: a case study page that is on the screen (`study`: the 404 and the Under Construction
 * page are served at a study's address too), a browser that knows the editor, a screen with a finger on it.
 */
export function holdArmed(pathname: string, study: boolean, knowsEditor: boolean, touch: boolean): boolean {
  return isStudyPath(pathname) && study && knowsEditor && touch;
}

/** The page a case study is drawn in. */
export const STUDY = "main.case-study";

/**
 * Where a press starts no hold: an image opened larger, which is drawn over the ring and the sheet and has its own
 * drags and taps, and the before and after box, where a finger resting on the grip is about to drag it.
 */
export const NOT_HELD = "dialog, .ba-box";

/** What the phone's own long press would do, switched off on the page while the hold is armed. */
const OWN_PRESS = [
  ["-webkit-touch-callout", "none"],
  ["-webkit-user-select", "none"],
  ["user-select", "none"],
] as const;

/** How much of the ring a press fills before its release stops being a tap on what is under it. */
export const HELD_NOT_TAPPED = 1 / 3;
/** How long after such a release a click is still that press's click. A browser sends it at once. */
const CLICK_FOLLOWS_MS = 400;

/**
 * Arms the hold on the whole page and gives back the way to disarm it. The ring is a `build-hold` span at the end of the
 * body, placed in the page's own coordinates (the root's box starts at the page's top left corner).
 */
export function armEditHold(open: () => void): () => void {
  const root = document.documentElement;
  const ring = document.createElement("span");
  ring.className = "build-hold edit-hold";
  ring.setAttribute("aria-hidden", "true");
  document.body.append(ring);
  const before = OWN_PRESS.map(([name]) => [name, root.style.getPropertyValue(name)] as const);
  for (const [name, value] of OWN_PRESS) root.style.setProperty(name, value);
  // The finger that filled a third of the ring or more comes up on whatever was under it: a link, an image that opens
  // larger. That press was the hold's, so the click the browser sends right after it is not the page's. Noted when the
  // finger lifts, so nothing else is ever swallowed: not a key's click, not a tap later on.
  let notAClickUntil = 0;
  const lifted = () => {
    if (ring.dataset.held === "on" && Number(ring.style.getPropertyValue("--held")) >= HELD_NOT_TAPPED) notAClickUntil = performance.now() + CLICK_FOLLOWS_MS;
  };
  const notAClick = (event: MouseEvent) => {
    if (performance.now() > notAClickUntil) return;
    notAClickUntil = 0;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("pointerup", lifted, true);
  window.addEventListener("click", notAClick, true);
  const close = createDoor(root, ring, open, (event) => !(event.target instanceof Element && event.target.closest(NOT_HELD)));
  root.dataset.editHold = "on";
  return () => {
    close();
    window.removeEventListener("pointerup", lifted, true);
    window.removeEventListener("click", notAClick, true);
    for (const [name, value] of before) {
      if (value) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
    ring.remove();
    delete root.dataset.editHold;
  };
}
