"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";

/**
 * Back to the top (Bernardo, Dec 18 and 19, 2026): the home page's scroll dot turned up, one dot, always on the right.
 * One line everywhere, the editor's folded dot's, 38px in from the window's right edge. It is one dot the whole way
 * (Bernardo, Dec 22, 2026): it shows once the header has left the window, holds the window's bottom right corner past the
 * end rows too, and parks in a band of its own over the footer, which carries it up with the page. Two dots trading
 * places there read as a jump.
 * A press scrolls smoothly to the top; with reduced motion it jumps. Not the home dot's glide: at its pace a long study
 * takes most of a minute to climb.
 * It is drawn in the editor's canvas too, a frame of its own, so it reads and scrolls the window it is drawn in, not
 * the global one.
 * The photography page wears it too, exactly as a study does (Bernardo, Dec 26, 2026): there the header that has to leave
 * the window is the page's own, so the page names it.
 */
export function BackToTop({ header = ".case-header" }: { /** The header that leaves the window before the dot shows: a selector. */ header?: string }) {
  const band = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  /** A press's ride to the top: the dot sits it out, so it never flashes on the way up (Bernardo, Dec 19, 2026). */
  const riding = useRef(false);

  useEffect(() => {
    const doc = band.current?.ownerDocument;
    const view = doc?.defaultView;
    if (!doc || !view) return;
    let frame = 0;
    const read = () => {
      frame = 0;
      // The ride ends at the top, or when the reader takes the page back.
      if (riding.current && view.scrollY <= 0) riding.current = false;
      const top = doc.querySelector(header);
      const past = top !== null && top.getBoundingClientRect().bottom < 0;
      // A study too short to scroll its header away still ends with the dot, once it has been scrolled at all. The foot is the next thing drawn after
      // the band: one that is not drawn (the enlarged view, closed) has no box, and an empty box reads as the window's top, which showed the dot on a page nobody had scrolled (Bernardo, Dec 29, 2026).
      let foot = band.current?.nextElementSibling ?? null;
      // Nor is the foot something that floats over the page (the enlarged view's pill): it is not in the page's flow.
      while (foot && (foot.getClientRects().length === 0 || view.getComputedStyle(foot).position === "fixed")) foot = foot.nextElementSibling;
      const ended = !!foot && foot.getBoundingClientRect().top < view.innerHeight;
      // Never on a page that has not been scrolled at all, however short it is.
      setShown(!riding.current && view.scrollY > 0 && (past || ended));
    };
    const takeBack = () => {
      riding.current = false;
    };
    const ask = () => {
      frame ||= view.requestAnimationFrame(read);
    };
    read();
    view.addEventListener("scroll", ask, { passive: true });
    view.addEventListener("resize", ask);
    const takers = ["wheel", "touchstart", "keydown"] as const;
    for (const type of takers) view.addEventListener(type, takeBack, { passive: true });
    return () => {
      view.removeEventListener("scroll", ask);
      view.removeEventListener("resize", ask);
      for (const type of takers) view.removeEventListener(type, takeBack);
      view.cancelAnimationFrame(frame);
    };
  }, [header]);

  const ride = (event: MouseEvent<HTMLButtonElement>) => {
    const view = event.currentTarget.ownerDocument.defaultView ?? window;
    const reduced = view.matchMedia("(prefers-reduced-motion: reduce)").matches;
    riding.current = true;
    setShown(false);
    view.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" });
  };
  return (
    <div ref={band} className="back-to-top" data-shown={shown ? "" : undefined}>
      <button type="button" className="home-dot back-to-top-dot" data-label="scroll" onClick={ride}>
        <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" aria-hidden="true">
          <path d="M8 13.5v-10M3.8 7.4 8 3.2l4.2 4.2" />
        </svg>
        <span className="home-dot-label">Top</span>
      </button>
    </div>
  );
}
