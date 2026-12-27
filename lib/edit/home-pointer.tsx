"use client";

import { useEffect, useState } from "react";
import { PointerDot, pointFromEvent, type Point } from "@/components/editor/PointerDot";
import { usePin } from "./pin";
import { editedAt } from "./pointer-yields";

/**
 * The edit dot on home and photography in edit mode: it wears the pointer only over what a click would edit (a field,
 * the photo block), as it does in a case study's editor, and everywhere else the browser's own pointer shows
 * (Bernardo, Dec 25, 2026). The page is marked as an edit canvas while this is mounted, which is what hides the cursor
 * under the dot.
 */
export function HomePointer() {
  const [point, setPoint] = useState<Point | null>(null);
  const pin = usePin(typeof document === "undefined" ? undefined : document);
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-edit-canvas", "");
    const leave = () => setPoint(null);
    const move = (event: PointerEvent) => {
      if (!editedAt(event.target as Element | null)) return leave();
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
  // A selected block (the photo block) holds the dot at its top center until it is let go.
  return <PointerDot point={pin ?? point} />;
}
