"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ErrorGlyph, EyeGlyph, EyeOffGlyph, HandleGlyph } from "../icons";
import { IndexRow, type IndexEntry } from "../IndexRow";
import { onEscape } from "./keys";

// How long the move status keeps its words. It is cleared once heard, so the same words can be heard again.
const STATUS_MS = 1000;

/** A study in the list. `id` names it to the parent in `onHide`. */
export type IndexEditEntry = IndexEntry & { id: string; hidden?: boolean };

type RowProps = IndexEditEntry & {
  // The row's place counted from 0, and how many studies the list holds.
  index: number;
  total: number;
  // From and to are places counted from 0. Called once per release or per key press, never for a move to the row's own place.
  onMove: (from: number, to: number) => void;
  // Called once per press of the eye with the new value of `hidden`.
  onHide: (id: string, hidden: boolean) => void;
};

/**
 * One study in edit mode: the public IndexRow (not edited) between a grip and an eye. The grip drags the row, or with
 * Up and Down moves it one place, and the eye hides or shows it. The row holds no study data: the parent reorders `rows`
 * and passes the new places back. A held row is carried: ground fill, the editor's one shadow, grabbing cursor, at once.
 */
export function IndexEditRow({ id, title, year, href, hidden = false, index, total, onMove, onHide }: RowProps) {
  const grip = useRef<HTMLButtonElement>(null);
  const held = useRef(false);
  const origin = useRef(0);
  const refocus = useRef(false);
  // How far the carried row is from where it was pressed. Null when the grip is not held.
  const [offset, setOffset] = useState<number | null>(null);

  // A row that moved in the list may be moved by the DOM, and a browser drops focus from a node it moves.
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (refocus.current && (!at || at === document.body)) grip.current?.focus();
    refocus.current = false;
  });

  const move = (to: number) => {
    refocus.current = true;
    onMove(index, to);
  };
  const cancel = () => {
    held.current = false;
    setOffset(null);
  };
  // The row's new place is the number of other rows whose middle is above the pointer.
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (!held.current) return;
    cancel();
    const rows = [...event.currentTarget.closest("ul")!.querySelectorAll<HTMLElement>(":scope > li[data-row]")];
    const middle = (row: Element) => row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2;
    const to = rows.filter((row, i) => i !== index && middle(row) < event.clientY).length;
    if (to !== index) move(to);
  };

  return (
    <li className="index-edit-row" data-row data-hidden={hidden || undefined} data-carried={offset !== null || undefined} style={offset ? { transform: `translateY(${offset}px)` } : undefined}>
      <button
        ref={grip}
        type="button"
        className="index-edit-btn index-edit-grip"
        aria-label={`Move ${title}`}
        onKeyDown={(event: KeyboardEvent) => {
          if (held.current) return onEscape(cancel)(event);
          const step = event.key === "ArrowUp" ? -1 : event.key === "ArrowDown" ? 1 : 0;
          if (!step) return;
          event.preventDefault();
          if (index + step >= 0 && index + step < total) move(index + step);
        }}
        onPointerDown={(event) => {
          try {
            event.currentTarget.setPointerCapture(event.pointerId);
          } catch {}
          event.currentTarget.focus();
          origin.current = event.clientY;
          held.current = true;
          setOffset(0);
        }}
        onPointerMove={(event) => held.current && setOffset(event.clientY - origin.current)}
        onPointerUp={release}
        // Cancelled, or the capture lost while held: the row goes back and nothing is reported. The capture the browser
        // drops after a release finds the grip let go, and does nothing.
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      >
        <HandleGlyph />
      </button>
      <IndexRow position={index + 1} title={title} year={year} href={href} />
      <button type="button" className="index-edit-btn index-edit-eye" aria-pressed={hidden} aria-label={`${hidden ? "Show" : "Hide"} ${title}`} onClick={() => onHide(id, !hidden)}>
        {hidden ? <EyeOffGlyph /> : <EyeGlyph />}
      </button>
    </li>
  );
}

type NewRowProps = {
  // Called once with the trimmed title on Enter. Never called for an empty or blank title.
  onCreate: (title: string) => void;
  // While true the row stays open, its field is read-only and it says "Creating <title>". When it goes false with no
  // `error`, the row closes and takes focus back.
  pending: boolean;
  // Said under the field in words, with the typed title kept and the field editable.
  error?: string;
};

// The last row: dashed and closed ("+ New case study"), or open with a title field.
function NewRow({ onCreate, pending, error }: NewRowProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [blank, setBlank] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  const was = useRef(pending);
  const messageId = useId();

  const close = () => {
    back.current = true;
    setOpen(false);
    setTitle("");
    setBlank(false);
  };
  useEffect(() => {
    if (was.current && !pending && !error) close();
    was.current = pending;
  }, [pending, error]);
  useEffect(() => {
    if (open) field.current?.focus();
    else if (back.current) opener.current?.focus();
    back.current = false;
  }, [open]);

  const keys = (event: KeyboardEvent) => {
    if (event.key === "Escape") return pending ? undefined : onEscape(close)(event);
    if (event.key !== "Enter") return;
    event.preventDefault();
    const trimmed = title.trim();
    if (pending) return;
    setBlank(!trimmed);
    if (trimmed) onCreate(trimmed);
  };

  const failed = !pending && (!!error || blank);
  const message = pending ? `Creating ${title.trim()}` : error || (blank ? "Give it a title" : "");

  return (
    <li className="slab index-new">
      {open ? (
        <>
          <input
            ref={field}
            className="editor-input"
            value={title}
            readOnly={pending}
            aria-label="Case study title"
            aria-invalid={failed || undefined}
            aria-describedby={messageId}
            onChange={(event) => {
              setTitle(event.target.value);
              setBlank(false);
            }}
            onKeyDown={keys}
          />
          <p id={messageId} role="status" className="index-new-message">
            {failed && <ErrorGlyph />}
            {message}
          </p>
        </>
      ) : (
        <button ref={opener} type="button" className="index-new-btn" onClick={() => setOpen(true)}>
          + New case study
        </button>
      )}
    </li>
  );
}

type ListProps = { rows: IndexEditEntry[] } & Pick<RowProps, "onMove" | "onHide"> & Partial<Pick<NewRowProps, "pending" | "error">> & Pick<NewRowProps, "onCreate">;

/**
 * The index list in edit mode: the studies in the order `rows` holds them, numbered by place, then the new row, in one list.
 * Holds no study data and saves nothing. A status line, mounted empty, says each move: "Moved to 2 of 7".
 */
export function IndexEditList({ rows, onMove, onHide, onCreate, pending = false, error }: ListProps) {
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!said) return;
    const later = setTimeout(() => setSaid(""), STATUS_MS);
    return () => clearTimeout(later);
  }, [said]);

  return (
    <>
      <ul className="index-list index-edit-list">
        {rows.map((row, i) => (
          <IndexEditRow
            key={row.id}
            {...row}
            index={i}
            total={rows.length}
            onHide={onHide}
            onMove={(from, to) => {
              onMove(from, to);
              setSaid(`Moved to ${to + 1} of ${rows.length}`);
            }}
          />
        ))}
        <NewRow onCreate={onCreate} pending={pending} error={error} />
      </ul>
      <p className="sr-only" role="status">
        {said}
      </p>
    </>
  );
}
