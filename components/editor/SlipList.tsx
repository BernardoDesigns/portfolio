"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { onEscape } from "./keys";

/** One slip the read found. `where` names the place ("Summary", "Text, block 6"). refused: its fix could not be written. */
export type SlipRow = { id: string; where: string; before: string; after: string; ticked: boolean; refused?: boolean };

export type SlipListProps = {
  rows: SlipRow[];
  onTick: (id: string, ticked: boolean) => void;
  /** sawAll: the list's end was in view at some point, so every row could be seen. */
  onFix: (sawAll: boolean) => void;
  onAsIs: (sawAll: boolean) => void;
  /** Cancel, or Esc from inside the list. The parent closes it in the same handler, as with every layer (see keys.ts). */
  onCancel: () => void;
};

export const SLIP_WORDS = {
  heading: (count: number) => `${count} ${count === 1 ? "slip" : "slips"} found`,
  fix: (count: number) => `Fix ${count} and publish`,
  asIs: "Publish as is",
  cancel: "Cancel",
  scroll: "Scroll to the end of the list first.",
  refused: "This line changed since it was read. Nothing was published.",
} as const;

/**
 * What the read found before a Publish, as one list: each row the words before and after, with a tick. It is the bar's
 * alert line, as the publish walk is, so the list and the bar are one surface. It holds the ticks' owner's rows and
 * one thing of its own: whether the list's end has been in view. Until it has, the fixes can't be sent: a row he could
 * not have seen is never written (Bernardo, Jan 2, 2027: "never change a word I haven't seen and approved first").
 */
export function SlipList({ rows, onTick, onFix, onAsIs, onCancel }: SlipListProps) {
  const heading = useRef<HTMLParagraphElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [sawAll, setSawAll] = useState(false);
  const ticked = rows.filter((row) => row.ticked).length;

  // The heading takes focus as the list opens: it is read out, and a stray Enter presses nothing.
  useEffect(() => heading.current?.focus(), []);

  // The end is in view when the list doesn't scroll, or has been scrolled to its last row. Once seen, it stays seen.
  useLayoutEffect(() => {
    const look = () => {
      const box = list.current;
      if (box && box.scrollTop + box.clientHeight >= box.scrollHeight - 8) setSawAll(true);
    };
    look();
    window.addEventListener("resize", look);
    return () => window.removeEventListener("resize", look);
  }, [rows.length]);
  const atEnd = () => {
    const box = list.current;
    if (box && box.scrollTop + box.clientHeight >= box.scrollHeight - 8) setSawAll(true);
  };

  const off = ticked === 0 || !sawAll;
  return (
    <div className="editor-layer editor-surface editor-slips" role="alert" onKeyDown={onEscape(onCancel)}>
      <p ref={heading} tabIndex={-1} className="editor-slips-count">
        <strong>{SLIP_WORDS.heading(rows.length)}</strong>
      </p>
      <ul ref={list} className="editor-slips-list" onScroll={atEnd}>
        {rows.map((row) => (
          <li key={row.id} data-refused={row.refused || undefined}>
            <label className="editor-slip">
              <input type="checkbox" checked={row.ticked} onChange={(event) => onTick(row.id, event.target.checked)} aria-label={`Fix ${row.before} to ${row.after}, ${row.where}`} />
              <span>
                <strong>{row.where}</strong> · <s>{row.before}</s> → {row.after}
                {row.refused && <span className="editor-slip-refused">{SLIP_WORDS.refused}</span>}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {!sawAll && ticked > 0 && <p className="editor-slips-hint">{SLIP_WORDS.scroll}</p>}
      <p className="editor-slips-actions">
        <button type="button" className="editor-btn editor-fill" aria-disabled={off || undefined} onClick={() => !off && onFix(sawAll)}>
          {SLIP_WORDS.fix(ticked)}
        </button>{" "}
        <button type="button" className="editor-btn" onClick={() => onAsIs(sawAll)}>
          {SLIP_WORDS.asIs}
        </button>{" "}
        <button type="button" className="editor-btn" onClick={onCancel}>
          {SLIP_WORDS.cancel}
        </button>
      </p>
    </div>
  );
}
