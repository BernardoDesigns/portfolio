import { useEffect, useState, type KeyboardEvent } from "react";

// Esc closes the top layer only: the key stops here, so a bar or layer under it never sees it.
export const onEscape = (close: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  close();
};

const STEP: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };

// Up and Down move focus between the matching items inside the handler's element, wrapping at the ends.
// Home and End jump to them.
export function arrowFocus(event: KeyboardEvent<HTMLElement>, selector: string) {
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(selector));
  const at = items.indexOf(document.activeElement as HTMLElement);
  const next =
    event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key in STEP ? (at + STEP[event.key] + items.length) % items.length : -1;
  if (next < 0) return;
  event.preventDefault();
  items[next].focus();
}

// A layer takes focus when it opens and gives it back to the control that was focused before it opened.
export function useReturnFocus() {
  const [opener] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  useEffect(() => () => (opener instanceof HTMLElement ? opener.focus() : undefined), [opener]);
}
