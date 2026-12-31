"use client";

import { useEffect, useRef } from "react";
import { arrowFocus, onEscape, onTabOut, pageButton, useReturnFocus } from "./keys";

/**
 * The session's history (docs/specs/session-history.md): Page > History. "Now" on top, then one row per step, newest
 * first. A press on a row is a look at that moment on the page itself; nothing changes until Restore.
 */
export const HISTORY = {
  title: "History",
  now: "Now",
  empty: "No steps yet",
  back: "Back to now",
  restore: (time: string) => `Restore ${time}`,
  restored: (time: string) => `Restored ${time}`,
  opened: (time: string) => `Opened ${time}`,
  earliest: (time: string) => `Earliest kept ${time}`,
  looking: (time: string, before?: string | null) => (before ? `Looking at ${time} · before ${before}` : `Looking at ${time}`),
  count: (steps: number) => (steps === 1 ? "1 step" : `${steps} steps`),
  startedOver: "History starts over: this draft was changed somewhere else.",
  notKept: "Steps aren't kept through a refresh in this window.",
} as const;

export type HistoryRow = {
  id: string;
  /** What the step changed, "Now", or the last row's "Opened 2:41 PM". */
  label: string;
  /** The step's time. The last row carries its time in its label, and has none here. */
  time?: string;
};

type Props = {
  /** "Now" first, the open last. */
  rows: HistoryRow[];
  /** The steps he can go back through, for the header. None: no count. */
  count?: number;
  /** The row being looked at, by id. None: the page is the real one. */
  looking?: string | null;
  /** The looked-at row's time, for Restore's own words. */
  lookingTime?: string;
  /** The line after a restore, until the list closes. */
  restored?: string | null;
  startedOver?: boolean;
  notKept?: boolean;
  /** A publish or a delete is running: the rows are read, not pressed. */
  disabled?: boolean;
  onLook: (id: string) => void;
  onBack: () => void;
  onRestore: () => void;
  onClose: () => void;
};

export function HistoryList({ rows, count, looking = null, lookingTime = "", restored = null, startedOver = false, notKept = false, disabled = false, onLook, onBack, onRestore, onClose }: Props) {
  const box = useRef<HTMLDivElement>(null);
  useReturnFocus({ opener: () => pageButton(box.current) });
  const option = (id: string) => box.current?.querySelector<HTMLElement>(`[role="option"][data-row="${CSS.escape(id)}"]`);
  const first = rows[0]?.id;

  // Focus opens on "Now", and comes back to it when a look ends (Back to now, Restore, Escape).
  const was = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (was.current === undefined || (was.current && !looking)) box.current?.querySelector<HTMLElement>('[role="option"]')?.focus();
    was.current = looking;
    // The looked-at row is in view: the foot's two buttons take room from the rows, most of it on a short phone.
    if (looking) box.current?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')?.scrollIntoView({ block: "nearest" });
  }, [looking]);

  // With no look on, focus leaving the list closes it, as the Page menu does: nothing stays open behind him. A look
  // keeps the list up while he presses the page or a device button.
  useEffect(() => {
    if (looking) return;
    const left = (event: FocusEvent) => {
      if (!(event.target as Element).closest?.(".editor-history")) return;
      setTimeout(() => {
        if (box.current && !document.activeElement?.closest(".editor-history")) onClose();
      });
    };
    document.addEventListener("focusout", left);
    return () => document.removeEventListener("focusout", left);
  }, [looking, onClose]);

  const at = looking ? rows.findIndex((row) => row.id === looking) : 0;
  const foot = looking ? null : restored ? restored : rows.length <= 1 && !startedOver ? HISTORY.empty : null;

  return (
    <div
      ref={box}
      role="dialog"
      aria-label={HISTORY.title}
      className="editor-surface editor-layer editor-menu editor-history"
      onKeyDown={(event) => {
        onEscape(looking ? onBack : onClose)(event);
        const onRow = (event.target as Element).matches('[role="option"]');
        // The arrows walk the rows from a row. On Back to now or Restore they are nobody's.
        if (onRow) arrowFocus(event, '[role="option"]');
        // Space looks on the way up (below). On the way down it would scroll the rows.
        if (event.key === " " && onRow) event.preventDefault();
        if (event.key === "Tab") {
          // A look keeps focus in the list: the row, Back to now, Restore, and round again.
          if (!looking) return onTabOut(onClose)(event);
          const stops = [option(looking), ...Array.from(box.current?.querySelectorAll<HTMLElement>("footer button") ?? [])].filter((stop): stop is HTMLElement => !!stop);
          const from = stops.findIndex((stop) => stop === document.activeElement);
          event.preventDefault();
          stops[(Math.max(from, 0) + (event.shiftKey ? -1 : 1) + stops.length) % stops.length]?.focus();
          return;
        }
        if (event.key !== "Enter" || !(event.target as Element).matches('[role="option"]')) return;
        event.preventDefault();
        if (!event.repeat) (event.target as HTMLElement).click();
      }}
      onKeyUp={(event) => {
        if (event.key !== " " || !(event.target as Element).matches('[role="option"]')) return;
        event.preventDefault();
        (event.target as HTMLElement).click();
      }}
    >
      <header>
        <span>{HISTORY.title}</span>
        {count ? <span>{HISTORY.count(count)}</span> : null}
      </header>
      <ul role="listbox" aria-label={HISTORY.title}>
        {rows.map((row, index) => (
          <li
            key={row.id}
            role="option"
            data-row={row.id}
            tabIndex={-1}
            aria-selected={index === at}
            aria-disabled={disabled || undefined}
            data-ahead={looking && index < at ? "" : undefined}
            onClick={disabled ? undefined : () => (row.id === first ? looking && onBack() : onLook(row.id))}
          >
            <span>{row.label}</span>
            {row.time ? <span>{row.time}</span> : null}
          </li>
        ))}
      </ul>
      {startedOver ? <p>{HISTORY.startedOver}</p> : null}
      {notKept ? <p>{HISTORY.notKept}</p> : null}
      {looking ? (
        <footer className="editor-group">
          <button type="button" className="editor-btn" onClick={onBack}>
            {HISTORY.back}
          </button>
          <button type="button" className="editor-btn editor-fill" onClick={onRestore}>
            {HISTORY.restore(lookingTime)}
          </button>
        </footer>
      ) : null}
      {/* Always there, and empty while the buttons are: a screen reader hears "Restored 3:13 PM" arrive in it. */}
      <div role="status" data-foot={!looking && foot ? "" : undefined}>
        {looking ? null : foot}
      </div>
    </div>
  );
}
