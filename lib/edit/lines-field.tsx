"use client";

import { useRef, useState } from "react";
import { saveLines } from "./studies";

const LINE = "[data-story-line]";

/**
 * The scrub story's lines on /edit, each typed where it sits. Leaving a line (or Enter) saves all of them to the site
 * as one commit; Esc puts that line's saved words back. A line left empty is dropped. A save that fails puts the line
 * back and says why.
 */
export function LinesField({ initial }: { initial: string[] }) {
  const saved = useRef(initial);
  const [lines, setLines] = useState(initial);
  // Bumped when the set of lines changes, so the fields are made again with the kept words.
  const [made, setMade] = useState(0);
  const [said, say] = useState("");
  return (
    <>
      {lines.map((line, at) => (
        <li key={`${made}-${at}`}>
          <span
            data-story-line
            contentEditable="plaintext-only"
            suppressContentEditableWarning
            role="textbox"
            aria-label={`Story line ${at + 1}`}
            onKeyDown={(event) => {
              if (event.key !== "Enter" && event.key !== "Escape") return;
              event.preventDefault();
              if (event.key === "Escape") event.currentTarget.textContent = saved.current[at] ?? "";
              event.currentTarget.blur();
            }}
            onBlur={async (event) => {
              const field = event.currentTarget;
              const typed = [...field.closest("ul")!.querySelectorAll(LINE)].map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim());
              if (typed.join("\n") === saved.current.join("\n")) return;
              say("Saving…");
              const result = await saveLines(typed).catch(() => ({ ok: false as const, error: "Couldn't save the story. Try again." }));
              if (result.ok) {
                const dropped = result.lines.length !== saved.current.length;
                saved.current = result.lines;
                if (dropped) {
                  setLines(result.lines);
                  setMade((n) => n + 1);
                }
                say("Saved. On the site in a minute or two.");
              } else {
                field.textContent = saved.current[at] ?? "";
                say(result.error);
              }
            }}
          >
            {line}
          </span>
        </li>
      ))}
      <li className="sr-only" role="status" data-lines-status>
        {said}
      </li>
    </>
  );
}
