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

/** The part of a window in view, from the window's top: all of it, or less while a phone's keyboard or a pinch covers some. */
export type Span = { roof: number; floor: number };

/**
 * The part of the window in view. A phone's keyboard either makes the window shorter or lies over its foot, and only
 * the visual viewport says which and by how much. Pinched in, the whole window counts: the person is looking around.
 */
export function spanFor(windowHeight: number, view: View | null | undefined): Span {
  if (!view || view.scale !== 1) return { roof: 0, floor: windowHeight };
  const roof = Math.max(0, Math.round(view.offsetTop));
  return { roof, floor: Math.max(roof, Math.min(windowHeight, Math.round(view.offsetTop + view.height))) };
}

/** `spanFor` of this window, now. */
export const spanNow = (): Span => spanFor(window.innerHeight, window.visualViewport);

/** The mark on the edit page's root while a field is typed in on a touch screen: the stylesheet parks the chip higher. */
export const TYPING = "data-touch-typing";

/** The media query of a device typed on by touch: its keyboard takes part of the window while text is typed in. */
export const TOUCH = "(pointer: coarse)";

/**
 * Where the tools of text being typed in go on a touch screen (Bernardo, Dec 29, 2026: the menu lay over the block
 * he was typing in, with the keyboard up). `from` and `to` are the text's top and bottom, `room` what the menu needs.
 * Beside the text, over or under, when there is room for them there in view, else docked at the top of the part in view, where the caret,
 * which the phone keeps just over its keyboard, is furthest from. Returns the box the menu hangs under or over.
 */
export function touchAnchor(from: number, to: number, room: number, span: Span): { top: number; height: number; docked: boolean } {
  if (from - room >= span.roof || to + room <= span.floor) return { top: from, height: to - from, docked: false };
  return { top: span.roof, height: 0, docked: true };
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
