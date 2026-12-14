"use client";

import { useRef, useState } from "react";
import { saveSentence } from "./studies";

/**
 * The home sentence on /edit, typed where it sits. It keeps what is typed until the field is left (or Enter), then
 * saves it to the site as one commit. One line of plain words: breaks are made spaces. Esc puts the saved words back.
 * A save that fails puts them back too and says why.
 */
export function SentenceField({ initial }: { initial: string }) {
  const saved = useRef(initial);
  const [said, say] = useState("");
  return (
    <>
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
          if (typed === saved.current) return;
          say("Saving…");
          const result = await saveSentence(typed);
          if (result.ok) {
            saved.current = typed;
            say("Saved. On the site in a minute or two.");
          } else {
            field.textContent = saved.current;
            say(result.error);
          }
        }}
      >
        {initial}
      </p>
      <span className="sr-only" role="status" data-sentence-status>
        {said}
      </span>
    </>
  );
}
