"use client";

// The emoji layer that hangs from the text bar (docs/specs/emoji-picker.md): a search field, the ones used lately, then
// every emoji by group. A press places one and the layer stays open. The list is handed in, since the kit loads nothing.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { findEmoji, known, ROW, type Emoji, type EmojiGroup } from "./emoji";
import { onEscape } from "./keys";

type Props = {
  // The list: null while it loads, "failed" when it could not.
  groups: EmojiGroup[] | null | "failed";
  // The characters used lately, newest first, as they were when the layer opened.
  lately: string[];
  onPick: (char: string) => void;
  onClose: () => void;
};

const CELL = "button.editor-emoji";

function Cells({ list }: { list: Emoji[] }) {
  return (
    <div className="editor-emoji-row">
      {list.map(([char, name]) => (
        // No Tab stop of its own: the arrows move through the cells, and Tab leaves them in one step.
        <button key={char} type="button" className="editor-emoji" tabIndex={-1} aria-label={name} title={name} data-char={char}>
          {char}
        </button>
      ))}
    </div>
  );
}

export function EmojiPicker({ groups, lately, onPick, onClose }: Props) {
  const [typed, setTyped] = useState("");
  const field = useRef<HTMLInputElement>(null);
  const list = Array.isArray(groups) ? groups : null;
  const found = useMemo(() => (list && typed.trim() ? findEmoji(list, typed) : null), [list, typed]);
  const recent = useMemo(() => (list ? known(list, lately) : []), [list, lately]);

  // Undo and redo in the search field are the field's own. The editor listens for them on the document, where React
  // listens too, so the key is stopped on the field itself, before either hears it: otherwise the last edit came off
  // the page under the open layer.
  useEffect(() => {
    const input = field.current;
    if (!input) return;
    const own = (event: globalThis.KeyboardEvent) => {
      const undo = (event.metaKey || event.ctrlKey) && (["z", "y"].includes(event.key.toLowerCase()) || ["KeyZ", "KeyY"].includes(event.code));
      if (undo) event.stopPropagation();
    };
    input.addEventListener("keydown", own);
    return () => input.removeEventListener("keydown", own);
  }, []);

  // One press handler for every cell: the layer draws some 1,900 of them.
  const press = (target: EventTarget) => {
    const char = (target as Element).closest?.<HTMLElement>(CELL)?.dataset.char;
    if (char) onPick(char);
  };

  // The arrows move by cell and by row, across the group names. Up from the top row is the search field.
  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ROW, ArrowDown: ROW }[event.key];
    if (!step) return;
    const at = (event.target as Element).closest<HTMLElement>(CELL);
    if (!at) return;
    event.preventDefault();
    const rows = [...event.currentTarget.querySelectorAll<HTMLElement>(".editor-emoji-row")];
    const row = at.parentElement as HTMLElement;
    const cells = [...row.querySelectorAll<HTMLElement>(CELL)];
    const column = cells.indexOf(at);
    let next: HTMLElement | undefined;
    if (Math.abs(step) === 1) {
      // Off a row's end, on into the row before or after.
      const beside = rows[rows.indexOf(row) + step]?.querySelectorAll<HTMLElement>(CELL);
      next = cells[column + step] ?? (beside && beside[step === 1 ? 0 : beside.length - 1]);
    } else {
      const lineOf = (index: number) => Math.floor(index / ROW);
      const last = cells.length - 1;
      if (column + step >= 0 && column + step <= last) next = cells[column + step];
      // A short last line: down from over its gap lands on its last cell.
      else if (step > 0 && lineOf(column) < lineOf(last)) next = cells[last];
      else {
        // Into the group before or after, at the same column where it has one.
        const other = rows[rows.indexOf(row) + Math.sign(step)]?.querySelectorAll<HTMLElement>(CELL);
        if (other?.length) {
          const start = step > 0 ? 0 : lineOf(other.length - 1) * ROW;
          next = other[Math.min(start + (column % ROW), other.length - 1)];
        } else if (step < 0) return field.current?.focus();
      }
    }
    next?.focus();
  };

  return (
    <div
      className="editor-layer editor-surface editor-emoji-layer"
      role="dialog"
      aria-label="Emoji"
      onKeyDown={onEscape(onClose)}
      // The bar holds every press so the text keeps its caret, and so a press on a cell leaves focus where it was.
      // The search field alone takes its press.
      onMouseDown={(event) => (event.target as Element).matches("input") && event.stopPropagation()}
      onClick={(event) => press(event.target)}
    >
      <input
        ref={field}
        className="editor-input"
        autoFocus
        type="text"
        aria-label="Search emoji"
        placeholder="Search emoji"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        onKeyDown={(event) => {
          // While a word is being composed, Down is the keyboard's own list.
          if (event.key !== "ArrowDown" || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.currentTarget.parentElement?.querySelector<HTMLElement>(CELL)?.focus();
        }}
      />
      <div className="editor-emoji-list" onKeyDown={move}>
        {groups === null && <p role="status">Loading</p>}
        {groups === "failed" && <p role="alert">The emoji list didn&apos;t load. Close this and try again.</p>}
        {found && (found.length ? <Cells list={found} /> : <p role="status">No emoji by that name.</p>)}
        {list && !found && (
          <>
            {recent.length > 0 && (
              <section aria-label="Lately">
                <h3>Lately</h3>
                <Cells list={recent} />
              </section>
            )}
            {list.map((group) => (
              <section key={group.name} aria-label={group.name}>
                <h3>{group.name}</h3>
                <Cells list={group.emoji} />
              </section>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
