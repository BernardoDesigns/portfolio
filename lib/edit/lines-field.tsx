"use client";

import { useRef, useState } from "react";
import { useHomeEdit } from "./home-editing";

const LINE = "[data-story-line]";

/**
 * The scrub story's lines on /edit, each typed where it sits. Leaving a line (or Enter) saves all of them into the home
 * draft; the bar says so, and Publish puts them on the site. Esc puts back the words the line had. A line left empty
 * is dropped once the draft has kept the rest. A save that fails puts the line back; the bar says why.
 */
export function LinesField({ initial }: { initial: string[] }) {
  const saved = useRef(initial);
  const [lines, setLines] = useState(initial);
  // Bumped when the set of lines changes, so the fields are made again with the kept words.
  const [made, setMade] = useState(0);
  const edit = useHomeEdit();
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
              const typed = [...event.currentTarget.closest("ul")!.querySelectorAll(LINE)].map((el) => (el.textContent ?? "").replace(/\s+/g, " ").trim());
              if (typed.join("\n") === saved.current.join("\n")) return;
              const field = event.currentTarget;
              const before = saved.current;
              saved.current = typed;
              const kept = (await edit({ lines: typed }))?.lines;
              if (!kept) {
                saved.current = before;
                field.textContent = before[at] ?? "";
                return;
              }
              saved.current = kept;
              if (kept.length === before.length) return;
              setLines(kept);
              setMade((n) => n + 1);
            }}
          >
            {line}
          </span>
        </li>
      ))}
    </>
  );
}
