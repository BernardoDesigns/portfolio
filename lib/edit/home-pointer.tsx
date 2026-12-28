"use client";

import { useEffect, useState } from "react";
import { PointerDot, pointFromEvent, type Point } from "@/components/editor/PointerDot";
import { PARKED, plainAt, wearsDot } from "./pointer-yields";

/**
 * The edit dot on home and photography in edit mode: it is the mouse all over the page, as it is in a case study's
 * editor (Bernardo, Dec 28, 2026), and makes way for the page's own links and controls, the editor's, and the field
 * being typed in. Over the GitHub strip it is the plain dot of the public page, with no pencil. The page is marked as an edit canvas while this is mounted, which is what hides the cursor under
 * the dot.
 */
export function HomePointer() {
  const [point, setPoint] = useState<Point | null>(null);
  const [plain, setPlain] = useState(false);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-edit-canvas", "");
    // Where the mouse last was, for the moment the bio lets the parked dot go: it is back on the mouse with no wait.
    let last: { point: Point | null; on: Element } | null = null;
    const leave = () => {
      last = null;
      setPoint(null);
    };
    const move = (event: PointerEvent) => {
      const target = event.target as Element | null;
      const at = pointFromEvent(event);
      last = target && at ? { point: at, on: target } : null;
      setPoint(wearsDot(target) ? at : null);
      setPlain(plainAt(target));
    };
    const parked = new MutationObserver(() => setPoint(last?.on.isConnected && wearsDot(last.on) ? last.point : null));
    parked.observe(root, { attributes: true, attributeFilter: [PARKED] });
    document.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      parked.disconnect();
      document.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeAttribute("data-edit-canvas");
    };
  }, []);
  return <PointerDot point={point} plain={plain} />;
}
