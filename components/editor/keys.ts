import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { KEYS_IDLE, navigates, watchKeyboardLook } from "@/lib/shortcut/keyboard-look";

// The mark that a close in progress comes from Esc. React flushes a discrete event's update, and the closing layer's
// cleanup, in a microtask after the handler, so the mark clears on a timer at the end of the task, which is after that
// flush. An Esc that closes nothing (Done, Exit, a question going back to its menu) leaves no mark for a later task.
// A parent must therefore close the layer inside the Esc handler itself, never after an await or a transition:
// a parent that closes late loses the return of focus.
let escClosing = false;
function noteEscape() {
  escClosing = true;
  setTimeout(() => (escClosing = false), 0);
}

// Esc closes the top layer only: the key stops here, so a bar or layer under it never sees it, and it marks the close
// as an Esc close for `useReturnFocus`. Every Esc handler that closes a layer goes through it, a parent's handler on the
// edit root included, and `close` must close the layer synchronously.
export const onEscape = (close: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  noteEscape();
  close();
};

// Up and Down move focus between the matching items inside the handler's element, wrapping at the ends.
// Home and End jump to them.
export function arrowFocus(event: KeyboardEvent<HTMLElement>, selector: string) {
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(selector));
  if (items.length === 0) return;
  const last = items.length - 1;
  const at = items.indexOf(document.activeElement as HTMLElement);
  let next: number;
  if (event.key === "Home") next = 0;
  else if (event.key === "End") next = last;
  else if (event.key === "ArrowDown") next = at === last ? 0 : at + 1;
  else if (event.key === "ArrowUp") next = at <= 0 ? last : at - 1;
  else return;
  event.preventDefault();
  items[next].focus();
}

// Tab and Shift+Tab move focus around the matching items inside the handler's element and never out of it.
export function trapTab(event: KeyboardEvent<HTMLElement>, selector = "button") {
  if (event.key !== "Tab") return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(selector));
  const at = items.indexOf(document.activeElement as HTMLElement);
  const step = event.shiftKey ? -1 : 1;
  event.preventDefault();
  items[(at + step + items.length) % items.length].focus();
}

// Draws a focus look only while the keyboard is in use. The rule and its mark (data-keys-idle on <html>) are in
// lib/shortcut/keyboard-look.ts, and the root layout puts them on every page; an editor adds its canvas, which is another
// window. The two are kept in step: a Tab pressed in the canvas can land in the bar, and has to show where it landed.
export function useKeyboardLook(canvas?: Document) {
  useLayoutEffect(() => {
    const stops = [watchKeyboardLook(document)];
    if (canvas && canvas !== document) {
      const root = document.documentElement;
      stops.push(watchKeyboardLook(canvas));
      // The canvas can come up after the keyboard is in use.
      canvas.documentElement.toggleAttribute(KEYS_IDLE, root.hasAttribute(KEYS_IDLE));
      for (const [from, to] of [[document, canvas.documentElement], [canvas, root]] as const) {
        const press = () => void to.toggleAttribute(KEYS_IDLE, true);
        const key = (event: globalThis.KeyboardEvent) => void (navigates(event) && to.toggleAttribute(KEYS_IDLE, false));
        from.addEventListener("pointerdown", press, true);
        from.addEventListener("keydown", key, true);
        stops.push(() => {
          from.removeEventListener("pointerdown", press, true);
          from.removeEventListener("keydown", key, true);
        });
      }
    }
    return () => stops.forEach((stop) => stop());
  }, [canvas]);
}

// The same kind of mark for a close by Tab, holding its direction: focus then moves on from the opener, as Tab would have
// moved it from there.
let tabClosing: 1 | -1 | 0 = 0;

// Tab and Shift+Tab out of a layer close it, and focus moves to the control after or before the one that opened it.
// `close` must close the layer synchronously, as with Esc.
export const onTabOut = (close: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Tab") return;
  event.preventDefault();
  tabClosing = event.shiftKey ? -1 : 1;
  setTimeout(() => (tabClosing = 0), 0);
  close();
};

const TABBABLE = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]';

// The Tab stop after (1) or before (-1) an element, in its own document's order.
function beside(element: HTMLElement, step: 1 | -1) {
  const stops = [...element.ownerDocument.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (stop) => stop === element || (stop.tabIndex >= 0 && !stop.matches(":disabled") && stop.getClientRects().length > 0),
  );
  return stops[stops.indexOf(element) + step] ?? element;
}

// A focusable element of any document: a layer in the editor canvas lives in an iframe, whose elements are not this
// window's HTMLElements. The body is not one: Safari leaves focus there when a button is pressed by pointer.
const focusable = (element: Element | null | undefined): element is HTMLElement =>
  !!element?.isConnected &&
  element !== element.ownerDocument.body &&
  element !== element.ownerDocument.documentElement &&
  typeof (element as HTMLElement).focus === "function";

// The Page button, seen from a layer above the status chip.
export const pageButton = (layer: Element | null | undefined) =>
  layer?.closest(".editor-chip-wrap")?.querySelector('.editor-bar [aria-haspopup="menu"]');

type Openers = {
  // The control that opened the layer, when it is not the one focused as the layer mounts (a "+" inside the canvas iframe,
  // which this window sees as the iframe). Read once, as the layer mounts.
  opener?: () => Element | null | undefined;
  // Where focus goes when the opener is gone by the time the layer closes (a page menu item that opened the popover).
  fallback?: () => Element | null | undefined;
};

// A layer takes focus when it opens and gives it back to the control that was focused before it opened, but only when
// focus was inside the layer or nowhere as it closed. If focus already sits on another control, it stays there.
// The exceptions are a close by Esc, which returns focus wherever it sits (criteria 7 and 53), and a close by Tab, which
// moves on from the opener: onEscape and onTabOut mark them, and the layer must close inside that handler (see the marks).
export function useReturnFocus({ opener, fallback }: Openers = {}) {
  const [focused] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  const found = useRef<{ opener?: Element | null; fallback?: Element | null }>({});
  useLayoutEffect(() => {
    found.current = { opener: [opener?.(), focused].find(focusable), fallback: fallback?.() };
    // Read once: the layer's openers are the ones it opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(
    () => () => {
      const byEsc = escClosing;
      const byTab = tabClosing;
      escClosing = false;
      tabClosing = 0;
      const back = [found.current.opener, found.current.fallback].find(focusable);
      if (!back) return;
      if (byTab) return beside(back, byTab).focus();
      // The layer is gone by now, so focus that was inside it has fallen back to the body.
      const doc = back.ownerDocument;
      const at = doc.activeElement;
      const nowhere = !at || at === doc.body || at === doc.documentElement;
      if (byEsc || nowhere) back.focus();
    },
    [],
  );
}
