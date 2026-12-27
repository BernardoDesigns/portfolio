"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ErrorGlyph, HandleGlyph, LockGlyph } from "../icons";
import { IndexRow, type IndexEntry } from "../IndexRow";
import { onEscape, useKeyboardLook } from "./keys";
import { RowMenu, type RowFacts } from "./RowMenu";

// How long the move status keeps its words. It is cleared once heard, so the same words can be heard again.
const STATUS_MS = 1000;

/** Where a study stands, in the words lib/edit/load.ts lists it by. */
export type IndexStatus = "Draft" | "Unpublished changes" | "Published";

/**
 * A study in the list. `id` names it to the parent in every callback. `status` is said in front of the arrow, behind the
 * pink dot Publish wears when there is something to publish; Published, or none, says nothing. `locked`: its link asks
 * visitors for the password, and a lock stands in front of its arrow. `noLock`: a sample study, which can't be locked,
 * unpublished or deleted, so its menu has none of the three. `live`: its page is on the site, so it can be unpublished.
 */
export type IndexEditEntry = Omit<IndexEntry, "locked"> & { id: string; hidden?: boolean; locked?: boolean; noLock?: boolean; live?: boolean; status?: IndexStatus };

/** The slot a held row is making: it is moving from place `from` to place `to`, and its own height is the room to make. */
type Room = { from: number; to: number; height: number };

type RowProps = IndexEditEntry & {
  // The row's place counted from 0, and how many studies the list holds.
  index: number;
  total: number;
  // From and to are places counted from 0. Called once per release or per key press, never for a move to the row's own place.
  onMove: (from: number, to: number) => void;
  // Called once per press of the menu's eye line with the new value of `hidden`.
  onHide: (id: string, hidden: boolean) => void;
  // Called once per press of the menu's lock line with the new value of `locked`. Left out, no menu has one.
  onLock?: (id: string, locked: boolean) => void;
  // The menu's three that happen right away. Each line is there only when its callback is; Unpublish and Delete are
  // called from their question's second button, never from the line.
  onDuplicate?: (id: string) => void;
  // Copies the study's public link and answers whether it got to the clipboard. The line is there only for a study that
  // is on the site and hidden: off the index, or behind the password.
  onCopy?: (id: string) => Promise<boolean>;
  onUnpublish?: (id: string) => void;
  onDelete?: (id: string) => void;
  // What those two questions may truthfully say about GitHub, asked as one opens. Left out, the cautious words.
  facts?: (id: string) => Promise<RowFacts>;
  // How far this row has slid to make room for a held row, in px.
  shift?: number;
  // Called with the slot as this row is held and moves, null when it lets go or is cancelled.
  onRoom?: (room: Room | null) => void;
};

// Where a held row would land: the number of other rows whose middle is above the pointer. The middles come from the
// rows' layout, not from where a slide has them, so a row sliding aside never changes the answer.
function landing(held: HTMLElement, y: number) {
  const list = held.parentElement!;
  const rows = [...list.querySelectorAll<HTMLElement>(":scope > li[data-row]")];
  const top = list.getBoundingClientRect().top - rows[0].offsetTop;
  return rows.filter((row) => row !== held && top + row.offsetTop + row.offsetHeight / 2 < y).length;
}

/**
 * One study in edit mode: the public IndexRow (not edited) between a grip and the more button (Bernardo, Dec 24, 2026,
 * in place of the eye and the lock that stood there). The grip drags the row, or with Up and Down moves it one place.
 * The dots open the row's menu: hide or show, lock or unlock, duplicate, unpublish, delete. What a row says about
 * itself stands in front of its arrow: its status, and a lock while it is locked. A hidden row says so with its dimmed
 * title alone. The row holds no study data: the parent reorders `rows` and passes the new places back. A held row is
 * carried: ground fill, the editor's one shadow, grabbing cursor, at once.
 */
export function IndexEditRow({ id, title, href, hidden = false, locked = false, noLock = false, live = false, status, index, total, onMove, onHide, onLock, onDuplicate, onCopy, onUnpublish, onDelete, facts, shift = 0, onRoom }: RowProps) {
  const grip = useRef<HTMLButtonElement>(null);
  const item = useRef<HTMLLIElement>(null);
  const held = useRef(false);
  const origin = useRef(0);
  const place = useRef(0);
  const refocus = useRef(false);
  // Where the row was on screen when it was let go, until it has glided from there into its slot.
  const letGo = useRef<number | null>(null);
  // How far the carried row is from where it was pressed. Null when the grip is not held.
  const [offset, setOffset] = useState<number | null>(null);

  // A row that moved in the list may be moved by the DOM, and a browser drops focus from a node it moves.
  useLayoutEffect(() => {
    const at = document.activeElement;
    if (refocus.current && (!at || at === document.body)) grip.current?.focus();
    refocus.current = false;
  });
  // A released row is in its slot now: it starts where it was let go and glides to nothing, from its new place.
  useLayoutEffect(() => {
    const el = item.current;
    if (!el || letGo.current === null) return;
    const from = letGo.current;
    letGo.current = null;
    el.style.transition = "none";
    el.style.transform = `translateY(${from - el.getBoundingClientRect().top}px)`;
    void el.offsetHeight;
    el.style.transition = "";
    el.style.transform = "";
  });

  // Any study can be locked, listed or hidden. Only a sample has no lock.
  const lockable = onLock !== undefined && !noLock;
  const waits = status && status !== "Published";

  const move = (to: number) => {
    refocus.current = true;
    onMove(index, to);
  };
  const cancel = () => {
    held.current = false;
    setOffset(null);
    onRoom?.(null);
  };
  const release = (event: PointerEvent<HTMLButtonElement>) => {
    if (!held.current) return;
    const to = landing(item.current!, event.clientY);
    const at = item.current!.getBoundingClientRect().top;
    cancel();
    if (to === index) return;
    letGo.current = at;
    move(to);
  };

  return (
    <li
      ref={item}
      className="index-edit-row"
      data-row
      data-hidden={hidden || undefined}
      data-carried={offset !== null || undefined}
      style={offset ? { transform: `translateY(${offset}px)` } : shift ? { transform: `translateY(${shift}px)` } : undefined}
    >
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
          place.current = index;
          held.current = true;
          setOffset(0);
        }}
        onPointerMove={(event) => {
          if (!held.current) return;
          setOffset(event.clientY - origin.current);
          const to = landing(item.current!, event.clientY);
          if (to === place.current) return;
          place.current = to;
          onRoom?.({ from: index, to, height: item.current!.offsetHeight });
        }}
        onPointerUp={release}
        // Cancelled, or the capture lost while held: the row goes back and nothing is reported. The capture the browser
        // drops after a release runs this again, and it sets what is already set.
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      >
        <HandleGlyph />
      </button>
      <IndexRow
        position={index + 1}
        title={title}
        href={href}
        note={
          waits || locked ? (
            <span className="index-notes">
              {waits && (
                <span className="index-status">
                  <span className="editor-dot" data-shape="ready" aria-hidden="true" />
                  <span className="index-status-words">{status}</span>
                </span>
              )}
              {locked && (
                <span className="index-mark">
                  <span className="sr-only">Locked</span>
                  <LockGlyph />
                </span>
              )}
            </span>
          ) : undefined
        }
      />
      {hidden && <span className="sr-only">Hidden</span>}
      <RowMenu
        title={title}
        hidden={hidden}
        locked={locked}
        onHide={(next) => onHide(id, next)}
        onLock={lockable ? (next) => onLock(id, next) : undefined}
        onDuplicate={onDuplicate && (() => onDuplicate(id))}
        // A study visitors can open but not find: off the index, or behind the password.
        onCopy={onCopy && live && (hidden || locked) ? () => onCopy(id) : undefined}
        onUnpublish={onUnpublish && live && !noLock ? () => onUnpublish(id) : undefined}
        onDelete={onDelete && !noLock ? () => onDelete(id) : undefined}
        facts={facts && (() => facts(id))}
      />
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

// The last row: dashed and closed ("+ New case study"), or open with a title field and Cancel. Esc cancels too.
function NewRow({ onCreate, pending, error }: NewRowProps) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [blank, setBlank] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  const was = useRef(pending);
  const messageId = useId();
  const fieldId = useId();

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
          <div className="index-new-field">
            <label htmlFor={fieldId}>Case study title</label>
            <div className="index-new-line">
              <input
                ref={field}
                id={fieldId}
                className="editor-input"
                placeholder="Case study title"
                value={title}
                readOnly={pending}
                aria-invalid={failed || undefined}
                aria-describedby={messageId}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setBlank(false);
                }}
                onKeyDown={keys}
              />
              {/* Nothing is made until Enter, so Cancel only closes the row. Gone while a study is being made. */}
              {!pending && (
                <button type="button" className="index-new-btn index-new-cancel" onClick={close}>
                  Cancel
                </button>
              )}
            </div>
          </div>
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

type ListProps = { rows: IndexEditEntry[] } & Pick<RowProps, "onMove" | "onHide" | "onLock" | "onDuplicate" | "onCopy" | "onUnpublish" | "onDelete" | "facts"> & Partial<Pick<NewRowProps, "pending" | "error">> & Pick<NewRowProps, "onCreate">;

/**
 * The index list in edit mode: the studies in the order `rows` holds them, numbered by place, then the new row, in one list.
 * Holds no study data and saves nothing. A status line, mounted empty, says each move: "Moved to 2 of 7".
 */
export function IndexEditList({ rows, onMove, onHide, onLock, onDuplicate, onCopy, onUnpublish, onDelete, facts, onCreate, pending = false, error }: ListProps) {
  useKeyboardLook();
  const [said, setSaid] = useState("");
  useEffect(() => {
    if (!said) return;
    const later = setTimeout(() => setSaid(""), STATUS_MS);
    return () => clearTimeout(later);
  }, [said]);

  // The rows make room for a held row: those between its place and its landing place slide one slot toward its place.
  const [room, setRoom] = useState<Room | null>(null);
  // Where each row was on screen, mid-slide or at rest, when a held row was let go into its slot, with the held row's id.
  // The reorder moves the rows in the DOM, which drops a slide still running, so each row starts from where it was seen
  // and glides to its new place. A row that had finished sliding starts at its place and does not move.
  const seen = useRef<{ held: string; tops: Map<string, number> } | null>(null);
  const listEl = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const was = seen.current;
    seen.current = null;
    if (!was) return;
    const items = [...listEl.current!.querySelectorAll<HTMLElement>(":scope > li[data-row]")];
    const flips = items.flatMap((el, i) => {
      const from = was.tops.get(rows[i].id);
      if (rows[i].id === was.held || from === undefined) return [];
      // Clear any slide left running, so the place read is the layout's own.
      el.style.transition = "none";
      el.style.transform = "";
      return [{ el, from }];
    });
    const starts = flips.map(({ el, from }) => from - el.getBoundingClientRect().top);
    flips.forEach(({ el }, n) => (el.style.transform = `translateY(${starts[n]}px)`));
    void listEl.current!.offsetHeight;
    flips.forEach(({ el }) => {
      el.style.transition = "";
      el.style.transform = "";
    });
  });

  const shiftOf = (i: number) => {
    if (!room || i === room.from) return 0;
    if (room.to > room.from) return i > room.from && i <= room.to ? -room.height : 0;
    return i >= room.to && i < room.from ? room.height : 0;
  };

  return (
    <>
      <ul ref={listEl} className="index-list index-edit-list">
        {rows.map((row, i) => (
          <IndexEditRow
            key={row.id}
            {...row}
            index={i}
            total={rows.length}
            onHide={onHide}
            onLock={onLock}
            onCopy={onCopy}
            onDuplicate={onDuplicate}
            onUnpublish={onUnpublish}
            onDelete={onDelete}
            facts={facts}
            shift={shiftOf(i)}
            onRoom={setRoom}
            onMove={(from, to) => {
              // Only a drag has rows that made room. A key press moves rows that were at rest, and they step.
              if (room) {
                const tops = new Map<string, number>();
                listEl.current!.querySelectorAll<HTMLElement>(":scope > li[data-row]").forEach((el, n) => tops.set(rows[n].id, el.getBoundingClientRect().top));
                seen.current = { held: row.id, tops };
              }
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
