import { useEffect, type RefObject } from "react";

/** The custom property the parked chip's `bottom` reads: how far to lift it so it sits in the part of the window in view. */
export const LIFT = "--editor-lift";
/** More than this under the view is a keyboard, which the chip stays behind: it never rides up over what is being typed. */
export const LIFT_MAX = 120;

type View = { offsetTop: number; height: number; scale: number };

/**
 * How far a fixed element's window ends under the part in view. `layoutBottom` is the bottom edge of the window the element
 * is fixed to, and `view` the visual viewport, both from that window's top. Nothing while pinched in, nothing for a keyboard.
 */
export function liftFor(layoutBottom: number, view: View) {
  const under = layoutBottom - (view.offsetTop + view.height);
  return view.scale === 1 && under > 0.5 && under <= LIFT_MAX ? Math.round(under) : 0;
}

/**
 * Keeps a `position: fixed` element parked in the window that is in view. iOS Safari, after its keyboard goes away, can leave
 * the window fixed things hang from taller than the part shown, so one parked at the bottom sits just under the screen
 * until a scroll, and again back at the top of the page (Bernardo, Dec 20, 2026: the edit dot on home). The element's own
 * box says where that window ends, so nothing is assumed about the browser: its bottom edge, plus its distance from the
 * bottom. Measured when the view changes size or moves, on scroll, and after focus leaves a field.
 */
export function useStayInView(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const element = ref.current;
    const view = window.visualViewport;
    if (!element || !view) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const lift = parseFloat(element.style.getPropertyValue(LIFT)) || 0;
      const gap = parseFloat(getComputedStyle(element).bottom) || 0;
      const next = liftFor(element.getBoundingClientRect().bottom + gap, view);
      if (next === lift) return;
      if (next) element.style.setProperty(LIFT, `${next}px`);
      else element.style.removeProperty(LIFT);
    };
    const soon = () => void (frame ||= requestAnimationFrame(measure));
    // The keyboard takes a moment to leave after the field loses focus, and says nothing when it has.
    let waits: number[] = [];
    const later = () => {
      waits.forEach(clearTimeout);
      waits = [100, 400, 800].map((ms) => window.setTimeout(soon, ms));
    };
    view.addEventListener("resize", soon);
    view.addEventListener("scroll", soon);
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    document.addEventListener("focusout", later);
    soon();
    return () => {
      cancelAnimationFrame(frame);
      waits.forEach(clearTimeout);
      view.removeEventListener("resize", soon);
      view.removeEventListener("scroll", soon);
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
      document.removeEventListener("focusout", later);
    };
  }, [ref]);
}
