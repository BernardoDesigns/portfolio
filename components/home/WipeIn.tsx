"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Wipes its pieces in from the left, once each, as they come into view (Bernardo's pick: wipe, plays once). The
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
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach(({ isIntersecting, target }) => {
          if (!isIntersecting) return;
          const piece = target as HTMLElement;
          piece.dataset.wipeState = "in";
          piece.addEventListener(
            "transitionend",
            () => delete piece.dataset.wipeState,
            { once: true },
          );
          observer.unobserve(piece);
        }),
      { rootMargin: "0px 0px -48px 0px" },
    );
    pieces
      .filter((piece) => piece.getBoundingClientRect().top > innerHeight)
      .forEach((piece) => {
        piece.dataset.wipeState = "armed";
        observer.observe(piece);
      });
    return () => observer.disconnect();
  }, [still]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
