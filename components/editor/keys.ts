import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";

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

// The keys that move or act from the keyboard. Any other key, a bare Shift or a shortcut, says nothing about where focus is.
const NAVIGATES = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Enter", " ", "Escape"]);
const IDLE = "data-keys-idle";
// How many parts of the page listen: the first marks it, and the mark goes with the last.
let listening = 0;

// Marks the page (data-keys-idle on <html>) unless the keyboard was the last thing used: from the moment an edit page is up,
// and again after every press. Script may move focus into what opens or loads, but only keyboard use draws where it is. The
// browser's own :focus-visible isn't enough: it matches what script focuses on a fresh page, and a control focused by a
// click starts to match on the next key of any kind, so Shift alone, as in the screenshot shortcut, drew the keyboard's
// underscore on a control nobody had reached. Every focus look in the stylesheet waits for the mark to go; a text field's
// line and caret do not. The canvas is another window, so it is heard and marked too. Pages that never call this (the
// public site) keep the browser's rule.
export function useKeyboardLook(canvas?: Document) {
  useLayoutEffect(() => {
    const docs = canvas && canvas !== document ? [document, canvas] : [document];
    const mark = (idle: boolean) => docs.forEach((doc) => doc.documentElement.toggleAttribute(IDLE, idle));
    const press = () => mark(true);
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Tab" || (NAVIGATES.has(event.key) && !event.metaKey && !event.ctrlKey)) mark(false);
    };
    if (listening++ === 0) mark(true);
    for (const doc of docs) {
      doc.addEventListener("pointerdown", press, true);
      doc.addEventListener("keydown", key, true);
    }
    return () => {
      for (const doc of docs) {
        doc.removeEventListener("pointerdown", press, true);
        doc.removeEventListener("keydown", key, true);
      }
      if (--listening === 0) mark(false);
    };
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
