"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { CheckGlyph, CopyGlyph, EyeGlyph, EyeOffGlyph, LinkGlyph, LockGlyph, LockOpenGlyph, MoreGlyph, TakeDownGlyph, TrashGlyph } from "../icons";
import { swipeDock } from "../home/dock-swipe";
import { arrowFocus, onEscape, trapTab } from "./keys";
import { askWords, COPY_LINK, INDEX_SHOW } from "./PageMenu";

// How long "Link copied" stands before the menu rolls back.
const COPIED_MS = 1100;

// The air between the dots and the menu that hangs from them, and between the menu and the window's edges.
const GAP = 6;
const EDGE = 12;
// How long the fold back takes at most (the pour is 320ms): after it the menu leaves the page.
const FOLD_MS = 400;

type Ask = "unpublish" | "delete";

/** What the two questions may truthfully say about GitHub (PageMenu's askWords). */
export type RowFacts = { locked: boolean; never: boolean };

export type RowMenuProps = {
  title: string;
  hidden: boolean;
  locked: boolean;
  // Called once per press with the new value. Both wait for Publish, as the eye and the lock always have.
  onHide: (hidden: boolean) => void;
  // Left out, the menu has no lock line (a sample study, or a list with no locks).
  onLock?: (locked: boolean) => void;
  // The three that happen at once. Each line shows only when its prop is passed; Unpublish and Delete ask first, and
  // fire from the question's second button only.
  onDuplicate?: () => void;
  // Copies the page's link, and answers whether it got to the clipboard. The line shows only when this is passed: a
  // study on the site that is hidden from the index or behind the password. The line then says so and the menu closes.
  onCopy?: () => Promise<boolean>;
  onUnpublish?: () => void;
  onDelete?: () => void;
  // Asked afresh each time a question opens. Until it answers, and if it never does, the questions say the cautious thing.
  facts?: () => Promise<RowFacts>;
};

/**
 * A row's more button and its menu (Bernardo, Dec 24, 2026): three dots at the row's end, and everything a row can do
 * behind them, each line led by its icon. Hide and Lock wait for Publish; Duplicate, Unpublish and Delete happen right
 * away, and the menu says which is which. The menu unrolls from behind the dots the way the home preview's window does
 * from its pill: one box that grows from the button's own square to the menu, and rolls back into it. A finger brings
 * it up from the bottom edge instead, like the preview's dock, under a handle that closes it; the page behind holds
 * still, and a swipe down closes it too.
 * Enter or Space opens with focus on the first line, the arrows move, Esc closes and gives focus back to the dots, Tab
 * closes and moves on. Unpublish and Delete swap the menu in place for their question, with focus on Keep it.
 */
export function RowMenu({ title, hidden, locked, onHide, onLock, onDuplicate, onCopy, onUnpublish, onDelete, facts }: RowMenuProps) {
  const dots = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  // open: unrolled. shown: on the page, which it still is while it rolls back.
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [touch, setTouch] = useState(false);
  const [ask, setAsk] = useState<Ask | null>(null);
  // The line that asked, to take focus when Keep it brings the menu back.
  const [back, setBack] = useState<Ask | null>(null);
  const [known, setKnown] = useState<RowFacts>();
  const [copied, setCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);
  const byTouch = useRef(false);
  const question = useId();

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) dots.current?.focus({ preventScroll: true });
  };

  // The closed box is the button's own square; open, it is the menu, hung from the button's corner, above it when
  // there is no room below. Under a finger the stylesheet places it and none of this applies.
  const place = (unrolled: boolean) => {
    const el = box.current;
    const button = dots.current;
    const content = inner.current;
    if (!el || !button || !content) return;
    if (touch) return el.removeAttribute("style");
    const b = button.getBoundingClientRect();
    const w = content.offsetWidth;
    const h = content.offsetHeight;
    const up = b.bottom + GAP + h > window.innerHeight - EDGE && b.top - GAP - h > EDGE;
    el.toggleAttribute("data-above", up);
    Object.assign(
      el.style,
      unrolled
        ? { left: `${Math.max(EDGE, b.right - w)}px`, top: `${up ? b.top - GAP - h : b.bottom + GAP}px`, width: `${w}px`, height: `${h}px` }
        : { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` },
    );
  };

  // Mounted closed, at the button's square, with no transition; the next effect unrolls it from there.
  useLayoutEffect(() => {
    const el = box.current;
    if (!shown || !el) return;
    el.style.transition = "none";
    place(false);
    void el.offsetHeight;
    el.style.transition = "";
    // Only when it mounts: the effect below follows every change after.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!shown || !el) return;
    el.toggleAttribute("data-open", open);
    el.inert = !open;
    place(open);
    if (!open) return;
    // Its place in the Tab order is the dots', so focus goes in by script: the first line, the line that asked, or Keep it.
    const target = ask ? "button" : back ? `[data-item="${back}"]` : '[role="menuitem"]';
    inner.current?.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown, open, ask, known]);

  // Rolled back: off the page once the fold has played, and the next opening starts from the menu, not a question.
  useEffect(() => {
    if (open || !shown) return;
    const later = setTimeout(() => {
      setShown(false);
      setAsk(null);
      setBack(null);
    }, FOLD_MS);
    return () => clearTimeout(later);
  }, [open, shown]);

  // A press anywhere else closes it and leaves focus where the press put it. A scroll or a resize moves the dots, and a
  // hung menu goes with them, at once and with no pour; the sheet is fixed to the screen and stays.
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      const at = event.target as Node;
      if (!box.current?.contains(at) && !dots.current?.contains(at)) close(false);
    };
    const moved = () => {
      const el = box.current;
      if (touch || !el) return;
      el.style.transition = "none";
      place(true);
      void el.offsetHeight;
      el.style.transition = "";
    };
    document.addEventListener("pointerdown", away);
    window.addEventListener("scroll", moved, { passive: true });
    window.addEventListener("resize", moved);
    return () => {
      document.removeEventListener("pointerdown", away);
      window.removeEventListener("scroll", moved);
      window.removeEventListener("resize", moved);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, touch]);

  // The sheet is the home preview's dock in every way a finger can tell (Bernardo, Dec 24, 2026): while it is up the
  // page behind holds still, a pull down moves it with the finger, and past a quarter of its height or on a flick it
  // closes. A tap outside still closes it.
  useLayoutEffect(() => {
    if (open && touch && box.current) return swipeDock(box.current, () => close());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, touch]);

  // What the question may say, asked as it opens.
  useEffect(() => {
    if (!ask || !facts) return;
    let live = true;
    facts().then(
      (now) => live && setKnown(now),
      () => {},
    );
    return () => {
      live = false;
      setKnown(undefined);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  // A line that does its thing closes the menu first, so focus is back on the dots when the row changes under it.
  const line = (id: string, icon: ReactNode, label: string, run: () => void, asks = false) => (
    <button
      key={id}
      type="button"
      role="menuitem"
      tabIndex={-1}
      className="editor-btn"
      data-item={id}
      onClick={() => {
        if (!asks) close();
        run();
      }}
    >
      {icon}
      {label}
    </button>
  );

  let body: ReactNode;
  if (ask) {
    const [words, yes] = askWords(ask, title, known);
    const keep = () => (setBack(ask), setAsk(null));
    body = (
      <div
        role="alertdialog"
        aria-labelledby={question}
        className="editor-menu"
        onKeyDown={(event) => {
          onEscape(keep)(event);
          trapTab(event);
        }}
      >
        <p id={question}>{words}</p>
        <div className="editor-group">
          <button type="button" className="editor-btn" onClick={keep}>
            Keep it
          </button>
          <button
            type="button"
            className="editor-btn"
            onClick={() => {
              close();
              (ask === "delete" ? onDelete : onUnpublish)?.();
            }}
          >
            {yes}
          </button>
        </div>
      </div>
    );
  } else {
    // Its own button, not `line`: it stays open to say the link was copied, then rolls back.
    const copy = onCopy && (
      <button
        key="copy"
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="editor-btn"
        data-item="copy"
        onClick={() =>
          void onCopy().then((ok) => {
            if (!ok) return close();
            setCopied(true);
            copiedTimer.current = setTimeout(() => close(), COPIED_MS);
          })
        }
      >
        {copied ? <CheckGlyph /> : <LinkGlyph />}
        <span aria-live="polite">{copied ? COPY_LINK.done : COPY_LINK.label}</span>
      </button>
    );
    const now = [copy, onDuplicate && line("duplicate", <CopyGlyph />, "Duplicate case study", onDuplicate), onUnpublish && line("unpublish", <TakeDownGlyph />, "Unpublish…", () => setAsk("unpublish"), true), onDelete && line("delete", <TrashGlyph />, "Delete case study…", () => setAsk("delete"), true)].filter(Boolean);
    body = (
      <div
        role="menu"
        aria-label={`More for ${title}`}
        className="editor-menu"
        onKeyDown={(event) => {
          onEscape(() => close())(event);
          arrowFocus(event, '[role="menuitem"]');
          // Tab leaves and closes, so nothing is left open behind the person; focus moves on from the dots.
          if (event.key === "Tab") close();
        }}
      >
        <small>On Publish</small>
        {line("eye", hidden ? <EyeGlyph /> : <EyeOffGlyph />, hidden ? INDEX_SHOW.item : "Hide from the index", () => onHide(!hidden))}
        {onLock && line("lock", locked ? <LockOpenGlyph /> : <LockGlyph />, locked ? "Remove the password" : "Lock behind the password", () => onLock(!locked))}
        {now.length > 0 && (
          <>
            <hr />
            <small>Right away</small>
            {now}
          </>
        )}
      </div>
    );
  }

  return (
    <>
      <button
        ref={dots}
        type="button"
        className="index-edit-btn index-edit-more"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More for ${title}`}
        onPointerDown={(event) => {
          byTouch.current = event.pointerType === "touch";
        }}
        onClick={(event) => {
          if (open) return close();
          // The sheet is for a finger. A device whose own pointer is a finger (a phone, a tablet) always gets it: there
          // a tap's pointerdown can land beside the dots and the browser still sends them the click, so the press alone
          // can't be trusted to say "touch" (Bernardo's iPhone, Dec 24, 2026: the hung menu came up once). On any other
          // device a finger's press gets the sheet, and a key or a screen reader (detail 0) the hung menu.
          const fingerFirst = typeof window.matchMedia === "function" && window.matchMedia("(hover: none), (pointer: coarse)").matches;
          setTouch(fingerFirst || (byTouch.current && event.detail > 0));
          setShown(true);
          // A fresh menu: nothing was copied yet.
          clearTimeout(copiedTimer.current);
          setCopied(false);
          setOpen(true);
        }}
      >
        <MoreGlyph />
      </button>
      {/* In the row, not in a portal: fixed to the screen, so it lies over the page all the same. */}
      {shown && (
        <div ref={box} className="index-edit-menu editor-surface" data-touch={touch || undefined}>
          <div ref={inner}>
            {touch && <button type="button" className="index-edit-menu-handle" aria-label="Close menu" onClick={() => close()} />}
            {body}
          </div>
        </div>
      )}
    </>
  );
}
