"use client";

import { useEffect, useState } from "react";
import type { Point } from "@/components/editor/PointerDot";

/**
 * The pinned edit dot (Bernardo, Dec 27, 2026, from his own sketch "Pin on the corner"): while a block is selected the
 * dot leaves the mouse and sits on the block like a map pin, and waits there until the block is let go. It is pinned
 * at the top center of the block's frame, his one note, so it is never on a corner's resize point or on the move
 * handle at the left edge. While it is pinned the mouse has the browser's own pointer everywhere. This undoes the
 * earlier choice, made on a sketch outside this project, not to park the dot on what is selected.
 */

/** On the canvas's root while the dot is pinned: the stylesheet gives the mouse its own pointer back (UNDER_DOT). */
export const PINNED = "data-edit-pinned";
/** The selected block's frame, drawn by the kit's BlockFrame. There is at most one. */
const FRAME = ".editor-frame";
/** How near the window's top the dot's center may come: its radius and a little air, so a block at the top keeps a whole dot. */
export const PIN_ROOF = 20;

type Rect = Pick<DOMRect, "top" | "bottom" | "left" | "width">;

/**
 * Where the dot is pinned for a frame at `box`, in the canvas's own window: the middle of its top edge. A block whose
 * top has scrolled out of view keeps the dot at the top of the window while any of it shows, and takes it along once
 * its foot goes too.
 */
export function pinPoint(box: Rect, offset = { left: 0, top: 0 }): Point {
  const y = Math.min(Math.max(box.top, PIN_ROOF), Math.max(box.bottom, box.top));
  return { x: Math.round(box.left + box.width / 2 + offset.left), y: Math.round(y + offset.top) };
}

/** The canvas iframe's own offset in the window, or none when the canvas is this page. */
function offsetOf(canvas: Document) {
  const host = canvas.defaultView?.frameElement as HTMLElement | null | undefined;
  const box = host?.getBoundingClientRect();
  return { left: box ? box.left + host!.clientLeft : 0, top: box ? box.top + host!.clientTop : 0 };
}

/**
 * The pin's place in the top window while a block in `canvas` is selected, else null. The frame is watched for, not
 * polled: a frame of work is scheduled only while there is a pin to keep on its block (scrolling, a resize, a drag).
 */
export function usePin(canvas: Document | undefined): Point | null {
  const [pin, setPin] = useState<Point | null>(null);
  useEffect(() => {
    if (!canvas?.body) return;
    const root = canvas.documentElement;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const box = canvas.querySelector(FRAME)?.getBoundingClientRect();
      if (!box) {
        root.removeAttribute(PINNED);
        return setPin(null);
      }
      root.setAttribute(PINNED, "");
      const next = pinPoint(box, offsetOf(canvas));
      setPin((last) => (last && last.x === next.x && last.y === next.y ? last : next));
      frame = requestAnimationFrame(measure);
    };
    const look = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const watch = new MutationObserver(look);
    watch.observe(canvas.body, { childList: true, subtree: true });
    look();
    return () => {
      watch.disconnect();
      cancelAnimationFrame(frame);
      root.removeAttribute(PINNED);
    };
  }, [canvas]);
  return pin;
}
