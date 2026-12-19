"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

/**
 * Back to the top (Bernardo, Dec 18 and 19, 2026): the home page's scroll dot turned up, one dot, always on the right.
 * While a study is read it floats at mid height in the frame's last column, which no text, heading or image reaches: it
 * shows once the header has left the window and bows out as the end rows arrive. There it rests, in a band of its own
 * between those rows and the footer, on the right. Phones float it too, in the bottom right corner.
 * A press scrolls smoothly to the top; with reduced motion it jumps. Not the home dot's glide: at its pace a long study
 * takes most of a minute to climb.
 * It is drawn in the editor's canvas too, a frame of its own, so it reads and scrolls the window it is drawn in, not
 * the global one.
 */
export function BackToTop() {
  const band = useRef<HTMLDivElement>(null);
  const [floating, setFloating] = useState(false);

  useEffect(() => {
    const doc = band.current?.ownerDocument;
    const view = doc?.defaultView;
    if (!doc || !view) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      const header = doc.querySelector(".case-header");
      const end = doc.querySelector(".case-neighbours") ?? band.current;
      const past = header !== null && header.getBoundingClientRect().bottom < 0;
      const before = end !== null && end.getBoundingClientRect().top > view.innerHeight;
      setFloating(past && before);
    };
    const ask = () => {
      frame ||= view.requestAnimationFrame(read);
    };
    read();
    view.addEventListener("scroll", ask, { passive: true });
    view.addEventListener("resize", ask);
    return () => {
      view.removeEventListener("scroll", ask);
      view.removeEventListener("resize", ask);
      view.cancelAnimationFrame(frame);
    };
  }, []);

  const ride = (event: MouseEvent<HTMLButtonElement>) => {
    const view = event.currentTarget.ownerDocument.defaultView ?? window;
    const reduced = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    view.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
  };
  const dot = (
    <button type="button" className="home-dot back-to-top-dot" data-label="scroll" onClick={ride}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" aria-hidden="true">
        <path d="M8 13.5v-10M3.8 7.4 8 3.2l4.2 4.2" />
      </svg>
      <span className="home-dot-label">Top</span>
    </button>
  );
  return (
    <>
      <div ref={band} className="back-to-top">
        {dot}
      </div>
      {/* Out of sight, the floating copy is out of reach too: no tab stop, nothing for a screen reader, one Top button. */}
      <div className="back-to-top back-to-top-float" data-shown={floating ? "" : undefined} inert={!floating} aria-hidden={!floating}>
        {dot}
      </div>
    </>
  );
}
