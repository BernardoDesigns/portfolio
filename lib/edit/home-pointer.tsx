"use client";

import { useEffect, useState } from "react";
import { PointerDot, pointFromEvent, type Point } from "@/components/editor/PointerDot";
import { FOLLOWS } from "./pointer-yields";

/**
 * Where the real cursor has work to do: a field being typed in, and the page's own controls (the index's grip and eye,
 * its new row, Sign out, the bar). The dot is for what a click would edit; a link or a button keeps the hand.
 */
const OPEN = 'input, textarea, [contenteditable]:not([contenteditable="false"])';
const YIELDS = `.index-edit-btn, .index-new, .edit-control, .editor-chip-wrap, ${FOLLOWS}`;

/**
 * The edit dot on home in edit mode: it wears the pointer over the whole page, as it does in a case study's editor,
 * and makes way for the cursor inside a field that has focus. The page is marked as an edit canvas while this is
 * mounted, which is what hides the cursor under the dot.
 */
export function HomePointer() {
  const [point, setPoint] = useState<Point | null>(null);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-edit-canvas", "");
    const leave = () => setPoint(null);
    const move = (event: PointerEvent) => {
      const target = event.target as Element | null;
      const open = document.activeElement?.matches(OPEN) ? document.activeElement : null;
      if (open?.contains(target) || target?.closest?.(YIELDS)) return leave();
      setPoint(pointFromEvent(event));
    };
    document.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      document.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeAttribute("data-edit-canvas");
    };
  }, []);
  return <PointerDot point={point} />;
}
