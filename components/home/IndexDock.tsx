"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CASE_OPEN } from "../case-transition";
import { swipeDock } from "./dock-swipe";
import type { IndexPreview } from "./index-previews";

/** The room kept between the tapped row and the dock's top edge. */
const AIR = 12;

/**
 * The phone's preview (Bernardo, Dec 22, 2026). A finger cannot hover, so the first tap on a row opens this window,
 * docked to the bottom edge, and "Tap to open" goes to the study. The button sits in the window and
 * fades in as it comes up. The rows above it stay live: another row swaps the words, and the same row, a swipe down on
 * the window, the X or Esc closes it. The page behind holds still until then (Bernardo, Dec 23, 2026). It goes by what touched the row, not by the screen's size, so a mouse or the keyboard always opens the
 * study itself, as does a page without script.
 * `list` is the rows it serves: the home index, or the pair at the end of a case study.
 */
export function IndexDock({ previews, list = ".home-index" }: { previews: IndexPreview[]; list?: string }) {
  const dock = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLAnchorElement>(null);
  const [open, setOpen] = useState<string | null>(null);
  // The words stay in the window while it slides away.
  const [shown, setShown] = useState<IndexPreview | null>(null);

  const rowOf = (href: string) => document.querySelector<HTMLElement>(`${list} .index-row[href="${CSS.escape(href)}"]`);
  const close = () => {
    if (open) rowOf(open)?.focus({ preventScroll: true });
    setOpen(null);
  };

  // Going back to home brings the same page out of hiding, so the dock shuts as the page goes.
  useLayoutEffect(() => () => setOpen(null), []);

  useEffect(() => {
    let finger = false;
    const onDown = (event: PointerEvent) => {
      finger = event.pointerType !== "mouse";
    };
    const onClick = (event: MouseEvent) => {
      // detail is 0 for a click made by a key: Enter on a row opens the study.
      if (!finger || event.detail === 0) return;
      const row = (event.target as Element).closest?.(`${list} .index-row`);
      const preview = row && previews.find(({ href }) => href === row.getAttribute("href"));
      if (!preview) return;
      // Caught on the way down, so the row's own link sees it as handled and stays on the page.
      event.preventDefault();
      setShown(preview);
      setOpen(open === preview.href ? null : preview.href);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [open, previews, list]);

  useLayoutEffect(() => {
    const row = open && rowOf(open);
    if (!row) return;
    const el = dock.current!,
      root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = innerHeight - el.offsetHeight;
    row.setAttribute("data-open", "");
    // Room under the page, so the last row can rise above the window too.
    root.style.setProperty("--dock-room", `${el.offsetHeight}px`);
    const hidden = row.getBoundingClientRect().bottom + AIR - top;
    if (hidden > 0) scrollBy({ top: hidden, behavior: still ? "instant" : "smooth" });
    button.current!.focus({ preventScroll: true });
    return () => {
      row.removeAttribute("data-open");
      root.style.removeProperty("--dock-room");
    };
  }, [open]);

  const up = open !== null;
  useLayoutEffect(() => {
    if (up) return swipeDock(dock.current!, () => setOpen(null));
  }, [up]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    // Scrolled away from the list, the window has nothing left to preview.
    const watch = new IntersectionObserver(([rows]) => !rows.isIntersecting && setOpen(null));
    watch.observe(document.querySelector(list)!);
    addEventListener("keydown", onKey);
    return () => {
      watch.disconnect();
      removeEventListener("keydown", onKey);
    };
  });

  return (
    <div ref={dock} className="index-dock" role="dialog" aria-labelledby="index-dock-title" data-open={open ? "" : undefined} inert={!open}>
      {shown && (
        <>
          <div className="index-dock-top">
            <p>{shown.meta}</p>
            <button type="button" className="icon-link" aria-label="Close preview" onClick={close}>
              <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <path d="m5 5 14 14M19 5 5 19" />
              </svg>
            </button>
          </div>
          <p id="index-dock-title" className="home-preview-title">
            {shown.title}
          </p>
          <p className="home-preview-summary">{shown.summary}</p>
          <Link ref={button} href={shown.href} className="index-dock-open" transitionTypes={[CASE_OPEN]}>
            Tap to open
          </Link>
        </>
      )}
    </div>
  );
}
