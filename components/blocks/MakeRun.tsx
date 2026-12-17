"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "../Button";
import { PlayGlyph } from "../icons";
import { EmbedFrame } from "./EmbedFrame";

/**
 * The button over a published Make site's poster. Until it is pressed nothing is asked of Figma and a scroll goes past the
 * block (Bernardo, Dec 17, 2026: nothing plays on its own while people scroll). Pressed, the site runs in place.
 */
export function MakeRun({ src, title }: { src: string; title: string }) {
  const [live, setLive] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  // Focus follows the button the press removed.
  useEffect(() => {
    if (live) frame.current?.focus();
  }, [live]);
  if (live) return <EmbedFrame src={src} title={title} ref={frame} />;
  return (
    <Button icon={<PlayGlyph />} onClick={() => setLive(true)}>
      Run it here
    </Button>
  );
}
