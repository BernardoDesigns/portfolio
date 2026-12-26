"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { headlineFit } from "./headline-fit";

/**
 * A page's h1 in edit mode (a case study's, Photography's), where the title is an inline field, not a string. It keeps --headline-fit in step
 * with its own text: set once, and again at every change while someone types. The public page renders a string and never this.
 */
export function FitHeadline({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const h1 = ref.current;
    if (!h1) return;
    const fit = () => {
      const value = headlineFit(h1.textContent ?? "");
      // On the case study header too: the header anchor stands as tall as the headline's capitals.
      for (const { style } of [h1, h1.closest<HTMLElement>(".case-header")].filter((el) => el !== null)) {
        if (value === undefined) style.removeProperty("--headline-fit");
        else style.setProperty("--headline-fit", String(value));
      }
    };
    fit();
    const observer = new MutationObserver(fit);
    observer.observe(h1, { characterData: true, childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return <h1 ref={ref} className={className}>{children}</h1>;
}
