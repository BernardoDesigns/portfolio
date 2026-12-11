import { useEffect, useState, type KeyboardEvent } from "react";

// Esc closes the top layer only: the key stops here, so a bar or layer under it never sees it.
export const onEscape = (close: () => void) => (event: KeyboardEvent) => {
  if (event.key !== "Escape") return;
  event.stopPropagation();
  close();
};

// A layer takes focus when it opens and gives it back to the control that was focused before it opened.
export function useReturnFocus() {
  const [opener] = useState(() => (typeof document === "undefined" ? null : document.activeElement));
  useEffect(() => () => (opener instanceof HTMLElement ? opener.focus() : undefined), [opener]);
}
