"use client";

import { useEffect, useState } from "react";
import { PointerDot, pointFromEvent, type Point } from "@/components/editor/PointerDot";
import { plainAt, wearsDot } from "./pointer-yields";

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
    const leave = () => setPoint(null);
    const move = (event: PointerEvent) => {
      const target = event.target as Element | null;
      setPoint(wearsDot(target) ? pointFromEvent(event) : null);
      setPlain(plainAt(target));
    };
    document.addEventListener("pointermove", move);
    root.addEventListener("pointerleave", leave);
    return () => {
      document.removeEventListener("pointermove", move);
      root.removeEventListener("pointerleave", leave);
      root.removeAttribute("data-edit-canvas");
    };
  }, []);
  return <PointerDot point={point} plain={plain} />;
}
