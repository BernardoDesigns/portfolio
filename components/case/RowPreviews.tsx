"use client";

import { useEffect, useRef } from "react";
import { KEYS_IDLE } from "@/lib/shortcut/keyboard-look";
import { IndexDock } from "../home/IndexDock";
import type { IndexPreview } from "../home/index-previews";
import { buttonWidth, DOT, holdIn, isApart, previewWindow, seatAt, wayOf } from "../home/preview-window";
import { PreviewSheet } from "../home/PreviewSheet";

const LIST = ".case-neighbours .index-list";

/**
 * The home index's preview on the two rows that end a case study (Bernardo, Dec 22, 2026): the window at the pointer, and
 * the dock on touch. A study is read with the regular pointer, so the dot only lives on these rows: it grows out of the
 * pointer into "Click to open" as a row is reached ("Click to enter password" on a locked study's row), and shrinks away as they are left. The keyboard and reduced motion
 * get button and window at the right of the row, in place. The dock is the public pages' alone: in edit mode a tap
 * on a row opens its editor.
 */
export function RowPreviews({ previews }: { previews: IndexPreview[] }) {
  return (
    <>
      <RowDot previews={previews} />
      <IndexDock previews={previews} list={LIST} />
    </>
  );
}

/**
 * The dot and its window on one list of rows. `list` is that list. Home in edit mode uses it too (Bernardo, Jan 1, 2027:
 * "I want the preview window to also show when you hover an index row when in edit mode"), with two more things to say:
 * `rowsOnly`: off a row's link (its handle, its menu, the new-study row) the dot is gone and the pointer is the
 * editor's own. `quiet`: while anything matches it (a row carried, a row's menu open, the list draining into a study,
 * a field open), nothing shows at all. docs/specs/preview-in-edit-mode.md.
 */
export function RowDot({ previews, list = LIST, rowsOnly = false, quiet }: { previews: IndexPreview[]; list?: string; rowsOnly?: boolean; quiet?: string }) {
  const dot = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = dot.current!;
    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const preview = previewWindow(sheet.current!, previews, () => {
      if (following && !last) frame = requestAnimationFrame(step);
    });
    const mouse = { x: 0, y: 0 },
      at = { x: 0, y: 0 };
    let row: Element | null = null,
      following = false,
      pinned = false,
      frame = 0,
      last = 0;

    const draw = () => {
      el.style.transform = sheet.current!.style.transform = `translate(${at.x}px, ${at.y}px)`;
      preview.move(at.x);
    };
    const show = (next: Element | null, now = false) => {
      row = next;
      el.dataset.over = next ? "row" : "";
      // A locked study's row: the button says so, and is as wide as its words.
      if (next) el.dataset.way = wayOf(next);
      preview.over(next, now);
    };
    const leave = () => {
      if (!following && !pinned) return;
      following = pinned = false;
      cancelAnimationFrame(frame);
      last = 0;
      show(null);
      delete el.dataset.shown;
      root.classList.remove("dot-cursor", "dot-apart");
    };
    const seat = (on: Element) => {
      Object.assign(at, seatAt(on));
      at.y = preview.hold(at.y);
      draw();
    };
    // The keyboard and reduced motion: nothing trails, so button and window sit on the row and stay with it.
    const pin = (next: Element) => {
      if (pinned && next === row) return;
      leave();
      pinned = true;
      el.dataset.shown = "";
      seat(next);
      show(next, true);
      seat(next);
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = 1 - Math.exp(-dt / DOT.lag);
      const x = row ? holdIn(mouse.x, root.clientWidth, buttonWidth(row)) : mouse.x;
      const y = preview.hold(mouse.y);
      root.classList.toggle("dot-apart", isApart(y, mouse.y));
      at.x += (x - at.x) * k;
      at.y += (y - at.y) * k;
      draw();
      if (Math.hypot(x - at.x, y - at.y) > 0.3) frame = requestAnimationFrame(step);
      else last = 0;
    };
    // The list, not the row, is where the dot lives, so it stays out in the gap between two rows.
    const hushed = () => Boolean(quiet && document.querySelector(quiet));
    const sense = (under: Element | null) => {
      if (!under?.closest(list) || hushed()) return leave();
      const next = under.closest(".index-row");
      if (rowsOnly && !next) return leave();
      if (reduced.matches) return next ? pin(next) : leave();
      if (pinned) leave();
      if (!following) {
        following = true;
        Object.assign(at, mouse);
        draw();
        el.dataset.shown = "";
        root.classList.add("dot-cursor");
      }
      if (next !== row) show(next);
      if (!last) frame = requestAnimationFrame(step);
    };

    let pointed = false,
      // The keyboard put the button where it is (edit mode asks the pointer again when rows settle, and must not then).
      keyed = false;
    const onMove = (event: PointerEvent) => {
      pointed = event.pointerType === "mouse" && fine.matches;
      if (!pointed) return;
      keyed = false;
      mouse.x = event.clientX;
      mouse.y = event.clientY;
      sense(event.target as Element);
    };
    const onLeave = () => {
      pointed = false;
      leave();
    };
    // The page moves under a still pointer, and no pointer event says so.
    const onScroll = () => {
      if (pinned && row) seat(row);
      else if (pointed) sense(document.elementFromPoint(mouse.x, mouse.y));
    };
    const onFocus = (event: FocusEvent) => {
      const next = (event.target as Element).closest?.(`${list} .index-row:focus-visible`);
      if (!next || !fine.matches || root.hasAttribute(KEYS_IDLE) || hushed()) return;
      keyed = true;
      pin(next);
    };
    const onBlur = () => {
      keyed = false;
      if (pinned) leave();
    };
    // Edit mode: a press on a row opens its editor with a full load, so button and window go at once, and the page
    // that comes back from the history comes back without them.
    const onClick = (event: MouseEvent) => {
      if ((event.target as Element).closest?.(`${list} .index-row`)) leave();
    };
    // Edit mode: rows change places under a still pointer (the handle's arrow keys, a row let go), and a menu closes
    // over one. What is under the pointer is asked again once the list has settled.
    // Not while the keyboard holds the button on a row: the mouse, at rest somewhere else, has no say until it moves.
    // Only the list's own transitions and a key count; the button's and the window's own would ask for ever.
    let settle = 0;
    const onSettle = (event: Event) => {
      if (!pointed || keyed) return;
      if (event.type === "transitionend" && !(event.target as Element).closest?.(`${list} > li`)) return;
      cancelAnimationFrame(settle);
      settle = requestAnimationFrame(() => pointed && !keyed && sense(document.elementFromPoint(mouse.x, mouse.y)));
    };

    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("focusin", onFocus);
    addEventListener("focusout", onBlur);
    root.addEventListener("pointerleave", onLeave);
    // Edit mode's alone: the public rows listen to nothing more than they did.
    if (rowsOnly) {
      addEventListener("click", onClick, true);
      addEventListener("pagehide", leave);
      addEventListener("transitionend", onSettle);
      addEventListener("keyup", onSettle);
    }
    return () => {
      cancelAnimationFrame(settle);
      removeEventListener("click", onClick, true);
      removeEventListener("pagehide", leave);
      removeEventListener("transitionend", onSettle);
      removeEventListener("keyup", onSettle);
      leave();
      preview.stop();
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
      removeEventListener("focusin", onFocus);
      removeEventListener("focusout", onBlur);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [previews, list, rowsOnly, quiet]);

  return (
    <div className="home-dot-anchor row-dot" aria-hidden="true">
      <PreviewSheet ref={sheet} />
      <div ref={dot} className="home-dot" data-follow="on" data-done="on">
        <span className="home-dot-open">Click to open</span>
        <span className="home-dot-open" data-way="password">
          Click to enter password
        </span>
      </div>
    </div>
  );
}
