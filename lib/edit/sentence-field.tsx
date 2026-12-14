"use client";

import { useRef } from "react";
import { useHomeEdit } from "./home-editing";

/**
 * The home sentence on /edit, typed where it sits. It keeps what is typed until the field is left (or Enter), then
 * saves it into the home draft; the bar says so, and Publish puts it on the site. One line of plain words: breaks are
 * made spaces. Esc puts back the words the field had when it was entered. A save that fails puts them back too; the bar says why.
 */
export function SentenceField({ initial }: { initial: string }) {
  const saved = useRef(initial);
  const edit = useHomeEdit();
  return (
    <p
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label="Home sentence"
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== "Escape") return;
        event.preventDefault();
        if (event.key === "Escape") event.currentTarget.textContent = saved.current;
        event.currentTarget.blur();
      }}
      onBlur={async (event) => {
        const field = event.currentTarget;
        const typed = (field.textContent ?? "").replace(/\s+/g, " ").trim();
        const before = saved.current;
        if (typed === before) return;
        saved.current = typed;
        if (await edit({ sentence: typed })) return;
        saved.current = before;
        field.textContent = before;
      }}
    >
      {initial}
    </p>
  );
}
