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
 * get button and window at the right of the row, in place. Public pages only: in edit mode a press on a row stays plain.
 */
export function RowPreviews({ previews }: { previews: IndexPreview[] }) {
  return (
    <>
      <RowDot previews={previews} />
      <IndexDock previews={previews} list={LIST} />
    </>
  );
}

function RowDot({ previews }: { previews: IndexPreview[] }) {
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
    const sense = (under: Element | null) => {
      if (!under?.closest(LIST)) return leave();
      const next = under.closest(".index-row");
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

    let pointed = false;
    const onMove = (event: PointerEvent) => {
      pointed = event.pointerType === "mouse" && fine.matches;
      if (!pointed) return;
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
      const next = (event.target as Element).closest?.(`${LIST} .index-row:focus-visible`);
      if (next && fine.matches && !root.hasAttribute(KEYS_IDLE)) pin(next);
    };
    const onBlur = () => pinned && leave();

    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("focusin", onFocus);
    addEventListener("focusout", onBlur);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      leave();
      preview.stop();
      removeEventListener("pointermove", onMove);
      removeEventListener("scroll", onScroll);
      removeEventListener("focusin", onFocus);
      removeEventListener("focusout", onBlur);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [previews]);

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
