"use client";

import type { MouseEvent } from "react";

/**
 * Back to the top (Bernardo, Dec 18, 2026): the home page's scroll dot turned up, centered in a band of its own just
 * above the footer, so it never covers content. A press scrolls smoothly to the top; with reduced motion it jumps. Not the
 * home dot's glide: at its pace a long study takes most of a minute to climb.
 * It is drawn in the editor's canvas too, a frame of its own, so it scrolls the window it is drawn in, not the global one.
 */
export function BackToTop() {
  const ride = (event: MouseEvent<HTMLButtonElement>) => {
    const view = event.currentTarget.ownerDocument.defaultView ?? window;
    const reduced = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    view.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
  };
  return (
    <div className="back-to-top">
      <button type="button" className="home-dot back-to-top-dot" data-label="scroll" onClick={ride}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" aria-hidden="true">
          <path d="M8 13.5v-10M3.8 7.4 8 3.2l4.2 4.2" />
        </svg>
        <span className="home-dot-label">Top</span>
      </button>
    </div>
  );
}
