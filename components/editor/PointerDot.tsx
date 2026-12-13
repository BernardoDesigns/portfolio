"use client";

import { useEffect, useRef } from "react";
import { PencilGlyph } from "../icons";

export type Point = { x: number; y: number };

const CAN_HOVER = "(hover: hover) and (pointer: fine)";
const REDUCED = "(prefers-reduced-motion: reduce)";
// The pour, as app/globals.css names it: --duration-pour 320ms and --ease-pour cubic-bezier(0.7, 0, 0.2, 1).
// A test holds these two to the tokens. Script eases the travel, because a CSS transition retargeted every frame freezes the dot.
export const POUR = { duration: 320, curve: [0.7, 0, 0.2, 1] } as const;

// The curve's output for an input in 0..1: find the curve parameter whose x is the input, then read its y.
export function pour(input: number) {
  if (input <= 0 || input >= 1) return Math.max(0, Math.min(1, input));
  const [x1, y1, x2, y2] = POUR.curve;
  const at = (t: number, a: number, b: number) => 3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t * t + t ** 3;
  let [low, high] = [0, 1];
  for (let step = 0; step < 24; step++) {
    const mid = (low + high) / 2;
    if (at(mid, x1, x2) < input) low = mid;
    else high = mid;
  }
  return at((low + high) / 2, y1, y2);
}

// The pointer in top-window coordinates: null for touch and pen, and for a mouse inside an iframe the point
// moved by the frame's own offset. The cms window passes the result to PointerDot's `point`.
export function pointFromEvent(event: { pointerType: string; clientX: number; clientY: number }, frame?: HTMLElement | null): Point | null {
  if (event.pointerType !== "mouse") return null;
  const box = frame?.getBoundingClientRect();
  return { x: event.clientX + (box ? box.left + frame!.clientLeft : 0), y: event.clientY + (box ? box.top + frame!.clientTop : 0) };
}

const FIELD = 'input, textarea, [contenteditable]:not([contenteditable="false"])';

// Where the dot steps aside for the real cursor: the places the canvas's cursor rule gives the cursor back (the
// editor's menus and layers, the block frame and its handle and points, the add line, an open field) and the
// selected block, the one wearing the frame. The cms window passes the answer for the pointer's target to `quiet`.
export function yieldsTo(target: Element | null) {
  if (!target?.closest) return false;
  if (target.closest(".editor-surface, .editor-frame, .editor-add")) return true;
  const open = target.ownerDocument.activeElement;
  if (open?.matches(FIELD) && open.contains(target)) return true;
  return !!target.closest(".editor-block")?.querySelector(":scope > .editor-frame");
}

// The edit dot: a pencil in an Ink dot that wears the pointer. It takes no click and no focus, and says nothing.
// It pours to the pointer once per move, then sits on it each frame until the pointer rests, and no frame is
// scheduled while it is still. A dot that was hidden appears on the pointer with no pour, and with reduced motion
// it is always on the pointer. Without a hovering, fine pointer it stays hidden. Quiet, it fades out and keeps
// following, so it fades back in on the pointer.
export function PointerDot({ point, quiet = false }: { point: Point | null; quiet?: boolean }) {
  const dot = useRef<HTMLDivElement>(null);
  const run = useRef<{ at: Point | null; from: Point; to: Point; start: number | null; fresh: boolean; frame: number }>({
    at: null, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, start: null, fresh: false, frame: 0,
  });
  const [x, y] = point ? [point.x, point.y] : [];

  useEffect(() => {
    const el = dot.current;
    const r = run.current;
    if (!el || !window.matchMedia?.(CAN_HOVER).matches) return;
    const write = (p: Point) => {
      r.at = p;
      el.style.translate = `${p.x}px ${p.y}px`;
    };
    const stop = () => {
      cancelAnimationFrame(r.frame);
      r.frame = 0;
    };
    const tick = (now: number) => {
      r.start ??= now;
      const t = pour(Math.min(1, (now - r.start) / POUR.duration));
      write({ x: r.from.x + (r.to.x - r.from.x) * t, y: r.from.y + (r.to.y - r.from.y) * t });
      r.frame = t < 1 || r.fresh ? requestAnimationFrame(tick) : 0;
      r.fresh = false;
    };
    if (x === undefined || y === undefined) {
      stop();
      r.at = null;
      el.hidden = true;
      return;
    }
    r.to = { x, y };
    r.fresh = true;
    if (!r.at || window.matchMedia(REDUCED).matches) {
      stop();
      write(r.to);
      el.hidden = false;
    } else if (!r.frame) {
      [r.from, r.start] = [r.at, null];
      r.frame = requestAnimationFrame(tick);
    }
  }, [x, y]);

  useEffect(() => () => cancelAnimationFrame(run.current.frame), []);

  return (
    <div ref={dot} className="pointer-dot" data-quiet={quiet || undefined} aria-hidden="true" hidden>
      <PencilGlyph />
    </div>
  );
}
