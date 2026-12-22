"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CASE_OPEN } from "../case-transition";
import type { IndexPreview } from "./index-previews";

/** The dot where the finger landed, before it stretches into the button. */
const DOT = 14;
/** The room kept between the tapped row and the dock's top edge. */
const AIR = 12;

type Tap = { x: number; y: number };

/**
 * The phone's preview (Bernardo, Dec 22, 2026). A finger cannot hover, so the first tap on a row opens this window,
 * docked to the bottom edge, and "Tap to open" goes to the study. The dot travels from the finger to the button. The
 * list stays live above it: another row swaps the words, and the same row, the X or Esc closes it. It goes by what
 * touched the row, not by the screen's size, so a mouse or the keyboard always opens the study itself, as does a page
 * without script.
 */
export function IndexDock({ previews }: { previews: IndexPreview[] }) {
  const dock = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLAnchorElement>(null);
  const flight = useRef<HTMLSpanElement>(null);
  const tap = useRef<Tap | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  // The words stay in the window while it slides away.
  const [shown, setShown] = useState<IndexPreview | null>(null);

  const rowOf = (href: string) => document.querySelector<HTMLElement>(`.home-index .index-row[href="${CSS.escape(href)}"]`);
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
      const row = (event.target as Element).closest?.(".home-index .index-row");
      const preview = row && previews.find(({ href }) => href === row.getAttribute("href"));
      if (!preview) return;
      // Caught on the way down, so the row's own link sees it as handled and stays on the page.
      event.preventDefault();
      if (!open) tap.current = { x: event.clientX, y: event.clientY };
      setShown(preview);
      setOpen(open === preview.href ? null : preview.href);
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("click", onClick, true);
    };
  }, [open, previews]);

  useLayoutEffect(() => {
    const row = open && rowOf(open);
    if (!row) return;
    const el = dock.current!,
      cta = button.current!,
      dot = flight.current!,
      root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = innerHeight - el.offsetHeight;
    row.setAttribute("data-open", "");
    // Room under the page, so the last row can rise above the window too.
    root.style.setProperty("--dock-room", `${el.offsetHeight}px`);
    const hidden = row.getBoundingClientRect().bottom + AIR - top;
    if (hidden > 0) scrollBy({ top: hidden, behavior: still ? "instant" : "smooth" });
    cta.focus({ preventScroll: true });

    const from = tap.current;
    tap.current = null;
    if (from && !still) {
      const place = (x: number, y: number, width: number, height: number) =>
        Object.assign(dot.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
      place(from.x - DOT / 2, from.y - DOT / 2, DOT, DOT);
      el.dataset.flying = "";
      dot.hidden = false;
      void dot.offsetWidth;
      // To where the button will be once the window has risen, which its own box does not say yet.
      place(cta.offsetLeft, top + cta.offsetTop, cta.offsetWidth, cta.offsetHeight);
      void Promise.allSettled(dot.getAnimations().map((move) => move.finished)).then(land);
    }
    function land() {
      delete el.dataset.flying;
      dot.hidden = true;
    }
    return () => {
      row.removeAttribute("data-open");
      root.style.removeProperty("--dock-room");
      land();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    // Scrolled away from the list, the window has nothing left to preview.
    const watch = new IntersectionObserver(([list]) => !list.isIntersecting && setOpen(null));
    watch.observe(document.querySelector(".home-index")!);
    addEventListener("keydown", onKey);
    return () => {
      watch.disconnect();
      removeEventListener("keydown", onKey);
    };
  });

  return (
    <>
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
      <span ref={flight} className="index-dock-flight" aria-hidden="true" hidden />
    </>
  );
}
