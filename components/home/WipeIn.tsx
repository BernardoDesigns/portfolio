"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Wipes its pieces in from the left as they come into view, and again each time the page has scrolled back up past
 * them (Bernardo, Dec 13 2026: it wipes every time, on desktop and phones). The
 * pieces are the elements marked data-wipe and each row of an index list inside it. Nothing is hidden without
 * script, with reduced motion, with `still` (home in edit mode), or for a piece already on screen when the page loads.
 */
export function WipeIn({
  children,
  className,
  still = false,
}: {
  children: ReactNode;
  className?: string;
  still?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (still || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const pieces = [
      ...ref.current!.querySelectorAll<HTMLElement>(
        "[data-wipe], .index-list > li",
      ),
    ];
    const root = ref.current!;
    // A piece wipes in once it is 48px into the window.
    const enter = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ isIntersecting, target }) => {
          const piece = target as HTMLElement;
          if (isIntersecting && piece.dataset.wipeState === "armed")
            piece.dataset.wipeState = "in";
        }),
      { rootMargin: "0px 0px -48px 0px" },
    );
    // It arms, or arms again, whenever it is wholly below the window: on load, and each time the page scrolls back
    // up past it. A piece that leaves through the top stays as it is.
    const leave = new IntersectionObserver((entries) =>
      entries.forEach(({ isIntersecting, boundingClientRect, target }) => {
        if (!isIntersecting && boundingClientRect.top >= innerHeight)
          (target as HTMLElement).dataset.wipeState = "armed";
      }),
    );
    const settle = ({ target }: TransitionEvent) => {
      const piece = target as HTMLElement;
      if (piece.dataset.wipeState === "in") delete piece.dataset.wipeState;
    };
    root.addEventListener("transitionend", settle);
    pieces.forEach((piece) => {
      // Armed here, not in the observer's first report, so nothing below the fold paints before it is hidden.
      if (piece.getBoundingClientRect().top > innerHeight)
        piece.dataset.wipeState = "armed";
      leave.observe(piece);
      enter.observe(piece);
    });
    return () => {
      enter.disconnect();
      leave.disconnect();
      root.removeEventListener("transitionend", settle);
      pieces.forEach((piece) => delete piece.dataset.wipeState);
    };
  }, [still]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
