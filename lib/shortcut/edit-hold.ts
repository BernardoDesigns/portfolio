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

/** Whether the hold is armed here: a case study page, a browser that knows the editor, a screen with a finger on it. */
export function holdArmed(pathname: string, knowsEditor: boolean, touch: boolean): boolean {
  return isStudyPath(pathname) && knowsEditor && touch;
}

/** What the phone's own long press would do, switched off on the page while the hold is armed, and what was there before. */
const OWN_PRESS = [
  ["-webkit-touch-callout", "none"],
  ["-webkit-user-select", "none"],
  ["user-select", "none"],
] as const;

/** How much of the ring a press fills before its release stops being a tap on what is under it. */
export const HELD_NOT_TAPPED = 1 / 3;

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
  // The finger that filled any of the ring comes up on whatever was under it: a link, an image that opens larger. That
  // press was the hold's, so its click is not the page's.
  const notAClick = (event: MouseEvent) => {
    // A third of the ring: a slow tap that only made it flash is still a tap.
    if (ring.dataset.held !== "on" || Number(ring.style.getPropertyValue("--held")) < HELD_NOT_TAPPED) return;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", notAClick, true);
  const close = createDoor(root, ring, open);
  root.dataset.editHold = "on";
  return () => {
    close();
    window.removeEventListener("click", notAClick, true);
    for (const [name, value] of before) {
      if (value) root.style.setProperty(name, value);
      else root.style.removeProperty(name);
    }
    ring.remove();
    delete root.dataset.editHold;
  };
}
