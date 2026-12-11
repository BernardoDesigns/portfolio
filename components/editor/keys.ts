import { useEffect, useState, type KeyboardEvent } from "react";

// Esc closes the top layer only: the key stops here, so a bar or layer under it never sees it.
export const onEscape = (close: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Escape") return;
  event.stopPropagation();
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
// The one exception is Esc, which closes the top layer wherever focus sits and always returns it (criteria 7 and 53).
export function useReturnFocus() {
  const [opener] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  useEffect(() => {
    let escaped = false;
    const key = (event: globalThis.KeyboardEvent) => (escaped = event.key === "Escape");
    const moved = () => (escaped = false);
    document.addEventListener("keydown", key, true);
    document.addEventListener("focusin", moved, true);
    return () => {
      document.removeEventListener("keydown", key, true);
      document.removeEventListener("focusin", moved, true);
      // The layer is gone by now, so focus that was inside it has fallen back to the body.
      const at = document.activeElement;
      const nowhere = !at || at === document.body || at === document.documentElement;
      if (opener instanceof HTMLElement && (escaped || nowhere)) opener.focus();
    };
  }, [opener]);
}
