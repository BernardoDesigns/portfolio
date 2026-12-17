"use client";

import type { MouseEvent } from "react";
import { glide, stopGlide } from "./glide";

const REDUCE = "(prefers-reduced-motion: reduce)";

/**
 * Work in the home page's header (Bernardo, Dec 17, 2026): the same link every other page has in its bar, so the
 * navigation reads the same everywhere. Here the index is on this page, so it rides down to it at the scroll dot's
 * pace. From below the index, or with reduced motion, it goes there at once. Without script it is a plain jump.
 */
export function WorkLink() {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const work = document.getElementById("work");
    if (!work) return;
    event.preventDefault();
    // Where the browser's own jump would land: the label's top, less its scroll margin.
    const place = () => work.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(work).scrollMarginTop) || 0);
    if (matchMedia(REDUCE).matches || scrollY >= place() - 1) {
      stopGlide();
      scrollTo({ top: place(), behavior: "instant" });
    } else glide(place);
  };
  return (
    <a href="#work" className="site-nav-link" onClick={onClick}>
      Work
    </a>
  );
}
