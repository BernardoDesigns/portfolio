"use client";

import { useEffect, useState } from "react";
import type { Box } from "./PointerMenu";

// Marks where a carried block will land. The parent places it inside the drop zone, from the drop rules' answer: `box` is in
// pixels from the drop zone's top left. It draws inside its own box (its dashed edge never reaches a neighbouring column),
// takes no pointer events and has no motion. Under 768 the canvas is stacked and no strip is drawn.
export function DropStrip({ box, label }: { box: Box; label: string }) {
  // The status line mounts empty and takes the label a frame later, so a screen reader hears each change once.
  const [said, setSaid] = useState("");
  useEffect(() => {
    const later = requestAnimationFrame(() => setSaid(label));
    return () => cancelAnimationFrame(later);
  }, [label]);

  return (
    <div className="editor-strip" style={{ top: box.top, left: box.left, width: box.width, height: box.height }}>
      <span aria-hidden="true">{label}</span>
      <p className="sr-only" role="status">{said}</p>
    </div>
  );
}
