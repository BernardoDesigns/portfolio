"use client";

import { useId, useState } from "react";
import { onEscape, useReturnFocus } from "./keys";

type Props = {
  // The names of the block types, in the order they are listed.
  types: string[];
  onPick: (type: string) => void;
  onClose: () => void;
};

// The block picker, anchored under the add line: a filter field over the list of block types.
// Focus stays in the field. Up and Down move the highlighted row and Enter picks it.
export function BlockPicker({ types, onPick, onClose }: Props) {
  const [typed, setTyped] = useState("");
  const [row, setRow] = useState(0);
  const list = useId();
  useReturnFocus();

  const shown = types.filter((type) => type.toLowerCase().includes(typed.toLowerCase()));
  const at = Math.min(row, shown.length - 1);

  return (
    <div
      role="dialog"
      aria-label="Add block"
      className="editor-surface editor-layer editor-picker"
      tabIndex={-1}
      onKeyDown={(event) => {
        onEscape(onClose)(event);
        if (event.key === "Tab") onClose();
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
