import type { ReactNode } from "react";

/**
 * A block's caption, under what it captions (Bernardo, Dec 29, 2026: every block takes its caption the way the slide
 * show does). On the page it is there only when it says something. On the editor's canvas `caption` is the field typed
 * in place, which shows its placeholder while empty: it is there once the block has its file or link (`filled`), and
 * not before.
 */
export function Caption({ caption, editing, filled = true }: { caption?: ReactNode; editing?: boolean; filled?: boolean }) {
  const shown = editing ? filled && caption != null && caption !== false : typeof caption === "string" ? caption.trim() !== "" : Boolean(caption);
  return shown ? <figcaption>{caption}</figcaption> : null;
}

/** The caption's words where a name is needed (a link, a player's title): on the canvas it is a field, and names nothing. */
export const captionWords = (caption: ReactNode) => (typeof caption === "string" ? caption.trim() : "");
