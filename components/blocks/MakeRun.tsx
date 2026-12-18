"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "../Button";
import { OpenGlyph, PlayGlyph } from "../icons";
import { EmbedFrame } from "./EmbedFrame";

/**
 * The button over a published Make site's poster. Until it is pressed nothing is asked of Figma and a scroll goes past the
 * block (Bernardo, Dec 17, 2026: nothing plays on its own while people scroll). Pressed, the site runs in place.
 * On a phone the box is too small for a whole site, so the control is a link to it in a new tab instead (Bernardo, the same
 * day). Both are in the page and the stylesheet shows one, so the right one is there before any script is.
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
    <>
      <Button icon={<PlayGlyph />} onClick={() => setLive(true)} data-make="here">
        Run it here
      </Button>
      <a className="btn" href={src} target="_blank" rel="noreferrer" data-make="away">
        <OpenGlyph />
        Open project
      </a>
    </>
  );
}
