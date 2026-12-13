"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { headlineFit } from "./headline-fit";

/**
 * The case study's h1 on the editor canvas, where the title is an inline field, not a string. It keeps --headline-fit in step
 * with its own text: set once, and again at every change while someone types. The public page renders a string and never this.
 */
export function FitHeadline({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const h1 = ref.current;
    if (!h1) return;
    const fit = () => {
      const value = headlineFit(h1.textContent ?? "");
      if (value === undefined) h1.style.removeProperty("--headline-fit");
      else h1.style.setProperty("--headline-fit", String(value));
    };
    fit();
    const observer = new MutationObserver(fit);
    observer.observe(h1, { characterData: true, childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return <h1 ref={ref}>{children}</h1>;
}
