import { useEffect, useState, type KeyboardEvent } from "react";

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

// A layer takes focus when it opens and gives it back to the control that was focused before it opened, but only when
// focus was inside the layer or nowhere as it closed. If focus already sits on another control, it stays there.
// The one exception is a close by Esc, which returns focus wherever it sits (criteria 7 and 53): onEscape marks it, and
// the layer must close inside that Esc handler (see the mark above).
export function useReturnFocus() {
  const [opener] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  useEffect(
    () => () => {
      const byEsc = escClosing;
      escClosing = false;
      // The layer is gone by now, so focus that was inside it has fallen back to the body.
      const at = document.activeElement;
      const nowhere = !at || at === document.body || at === document.documentElement;
      if (opener instanceof HTMLElement && (byEsc || nowhere)) opener.focus();
    },
    [opener],
  );
}
