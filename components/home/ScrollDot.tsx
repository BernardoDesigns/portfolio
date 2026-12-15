"use client";

import { useEffect, useRef } from "react";
import { readReveal, subscribeReveal } from "./reveal-progress";

/** Bernardo's picked dot (Dec 13, 2026): 48px, 50ms lag, "Scroll" label, progress ring, small once the story ends. */
export const DOT = { size: 48, small: 14, lag: 0.05 } as const;

/**
 * The scroll dot. It sits parked under the rule on load. With a fine pointer it takes over the cursor and trails it,
 * with a ring for the story's progress, then shrinks to a small dot once the story is done, and reads "Open" over an
 * index row, and steps aside for the regular pointer over the header's social links and theme switch. On touch, or with reduced motion, it stays parked and fades on the first scroll. Decoration only:
 * the page reads the same without it.
 */
export function ScrollDot() {
  const dot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = dot.current!;
    const root = document.documentElement;
    const fine = matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const target = { x: 0, y: 0 },
      at = { x: 0, y: 0 };
    let following = false,
      frame = 0,
      last = 0;

    // What the pointer is over. Asked again on every scroll and reveal step, since the page moves under a still
    // pointer and no pointer event says so.
    const sense = (under: Element | null) => {
      el.dataset.over = under?.closest?.(".index-row")
        ? "row"
        : under?.closest?.(".home-top :is(a, button)")
          ? "control"
          : "";
    };

    const paint = () => {
      if (following) sense(document.elementFromPoint(target.x, target.y));
      const progress = readReveal();
      const top = scrollY < 4;
      el.style.setProperty("--progress", String(progress));
      el.dataset.label = top && !following ? "scroll" : top ? "scroll" : "";
      el.dataset.ring = following && !top && progress < 1 ? "on" : "";
      el.dataset.done = following && progress >= 1 ? "on" : "";
      if (!following) el.style.opacity = String(Math.max(0, 1 - scrollY / 120));
    };

    const step = (now: number) => {
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      const k = 1 - Math.exp(-dt / DOT.lag);
      at.x += (target.x - at.x) * k;
      at.y += (target.y - at.y) * k;
      el.style.transform = `translate(${at.x}px, ${at.y}px)`;
      if (Math.hypot(target.x - at.x, target.y - at.y) > 0.3)
        frame = requestAnimationFrame(step);
      else last = 0;
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !fine.matches || reduced.matches)
        return;
      target.x = event.clientX;
      target.y = event.clientY;
      if (!following) {
        following = true;
        Object.assign(at, target);
        el.dataset.follow = "on";
        el.style.opacity = "1";
        root.classList.add("dot-cursor");
      }
      sense(event.target as Element);
      el.hidden = false;
      paint();
      if (!last) frame = requestAnimationFrame(step);
    };
    const onLeave = () => following && (el.hidden = true);
    // A row that wipes in under a still pointer only counts once its wipe has finished, after the last scroll event.
    const onSettle = (event: TransitionEvent) =>
      (event.target as Element).closest?.(".home-rest") && paint();

    addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerleave", onLeave);
    addEventListener("scroll", paint, { passive: true });
    addEventListener("transitionend", onSettle);
    const unsubscribe = subscribeReveal(paint);
    paint();
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      removeEventListener("scroll", paint);
      removeEventListener("transitionend", onSettle);
      root.classList.remove("dot-cursor");
      unsubscribe();
    };
  }, []);

  return (
    <div className="home-dot-anchor" aria-hidden="true">
      <div ref={dot} className="home-dot">
        <svg
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="square"
        >
          <path d="M8 2.5v10M3.8 8.6 8 12.8l4.2-4.2" />
        </svg>
        <span className="home-dot-open">Open</span>
        <span className="home-dot-label">Scroll</span>
      </div>
    </div>
  );
}
