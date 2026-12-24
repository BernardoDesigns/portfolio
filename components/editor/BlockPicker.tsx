"use client";

import { useEffect, useId, useRef, useState } from "react";
import { onEscape, onTabOut, useReturnFocus } from "./keys";

type Props = {
  // The names of the block types, in the order they are listed.
  types: string[];
  onPick: (type: string) => void;
  onClose: () => void;
};

// The add line the picker hangs under, and its "+".
const LINE = ".editor-add";

// The page around a frame's document (the canvas iframe's host), where it can be reached; none for a top-level page.
const around = (doc: Document) => {
  try {
    const host = doc.defaultView?.frameElement?.ownerDocument;
    return host && host !== doc ? host : null;
  } catch {
    return null;
  }
};

// The block picker, anchored under the add line: a filter field over the list of block types.
// Focus stays in the field. Up and Down move the highlighted row and Enter picks it.
/** Words a type answers to in the filter besides its name. */
const ALSO: Record<string, string> = { Embed: "Figma widget" };

export function BlockPicker({ types, onPick, onClose }: Props) {
  const [typed, setTyped] = useState("");
  const [row, setRow] = useState(0);
  const list = useId();
  const box = useRef<HTMLDivElement>(null);
  // The "+" it hangs under opened it, and gets focus back, in the canvas iframe too.
  useReturnFocus({ opener: () => box.current?.closest(LINE)?.querySelector(".editor-add-btn") });

  // A press outside the picker and its "+" closes it, and focus stays where the press put it. The "+" toggles it itself.
  // In the canvas iframe the bar is in the page around it, so the picker listens there too.
  const close = useRef(onClose);
  useEffect(() => void (close.current = onClose));
  useEffect(() => {
    const doc = box.current!.ownerDocument;
    const docs = new Set([doc, around(doc)].filter((each): each is Document => !!each));
    const away = (event: PointerEvent) => {
      const line = box.current?.closest(LINE) ?? box.current;
      if (!line?.contains(event.target as Node)) close.current();
    };
    for (const each of docs) each.addEventListener("pointerdown", away);
    return () => {
      for (const each of docs) each.removeEventListener("pointerdown", away);
    };
  }, []);

  // A type is also found by what it holds: "figma" and "widget" still find Embed, which was "Figma embed" until
  // Bernardo renamed it (Dec 24, 2026).
  const shown = types.filter((type) => `${type} ${ALSO[type] ?? ""}`.toLowerCase().includes(typed.toLowerCase()));
  const at = Math.min(row, shown.length - 1);

  return (
    <div
      ref={box}
      role="dialog"
      aria-label="Add block"
      className="editor-surface editor-layer editor-picker"
      tabIndex={-1}
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        onTabOut(onClose)(event);
        // A pick closes the picker and focus goes back to "+": the key is spent, or its keypress would press that button.
        if (event.key === "Enter" && shown.length) {
          event.preventDefault();
          onPick(shown[at]);
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          setRow((at + (event.key === "ArrowDown" ? 1 : -1) + shown.length) % shown.length);
        }
      }}
    >
      <input
        type="text"
        role="combobox"
        aria-label="Filter block types"
        aria-expanded={shown.length > 0}
        aria-controls={shown.length ? list : undefined}
        aria-activedescendant={shown.length ? `${list}-${at}` : undefined}
        placeholder="Type to filter"
        autoComplete="off"
        autoFocus
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
          setRow(0);
        }}
      />
      {shown.length > 0 && (
        <ul id={list} role="listbox" aria-label="Block types">
          {shown.map((type, index) => (
            <li
              key={type}
              id={`${list}-${index}`}
              role="option"
              aria-selected={index === at}
              onPointerMove={() => setRow(index)}
              onClick={() => onPick(type)}
            >
              {type}
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="editor-empty">{shown.length ? "" : `No block called "${typed}"`}</p>
    </div>
  );
}
