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

/**
 * Whether the part in view is another size than `seen`, its height when last looked at: a keyboard came or went.
 * The view's own height is read, not the span's, whose ends are rounded apart; a pixel of drift is a pan, not a
 * keyboard. A first look (`seen` is NaN) counts as a change.
 */
export const sizeChanged = (seen: number, height: number) => !(Math.abs(seen - height) <= 1);

/** The height of the part of this window in view, now. */
export const heightNow = () => window.visualViewport?.height ?? window.innerHeight;

/** `spanFor` of this window, now. */
export const spanNow = (): Span => spanFor(window.innerHeight, window.visualViewport);

/**
 * How far a place in the window is from the same place on the page: nothing for a thing pinned to the window, the
 * page's own scroll for a thing laid on the page. A box read from the page is counted from the window's corner, so a
 * thing on the page adds this to it. A phone moves a page that has nowhere to scroll, so the scroll is always read.
 */
export function pagePlace(position: string, page: { scrollX: number; scrollY: number }): [number, number] {
  return position === "absolute" ? [page.scrollX, page.scrollY] : [0, 0];
}

/** The mark on the edit page's root while a field is typed in on a touch screen: the stylesheet parks the chip higher. */
export const TYPING = "data-touch-typing";

/** The mark on the root once a field has been typed in on a touch screen, kept after the typing ends. */
export const TYPED = "data-touch-typed";

/** Whether `element` is one a phone brings its keyboard, or its own bar, up for. */
export function isTypedIn(element: Element | null | undefined): boolean {
  if (!element) return false;
  if ((element as HTMLElement).isContentEditable || element.closest('[contenteditable]:not([contenteditable="false"])')) return true;
  return element.matches('textarea, select, input:not([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="file"], [type="range"], [type="color"], [type="image"], [type="hidden"])');
}

/**
 * Marks the page's root while a field is typed in on a touch screen, in this window or in the canvas's: the phone
 * hangs a bar of its own over the window's foot while a field has focus (iOS's arrows and tick), keyboard up or not,
 * and the parked chip stood under it (Bernardo, Dec 29, 2026). The stylesheet parks the chip clear of that bar.
 * The chip calls this, so every page that wears the chip is covered: a case study, home, photography.
 */
export function useTouchTyping(canvas?: Document | null) {
  useEffect(() => {
    if (!window.matchMedia?.(TOUCH).matches) return;
    const root = document.documentElement;
    const pages = [document, ...(canvas && canvas !== document ? [canvas] : [])];
    // Focus that moves from one field to the next leaves and arrives in one turn: read once both have happened.
    let frame = 0;
    const read = () => {
      frame = 0;
      const typing = pages.some((page) => page.hasFocus() && isTypedIn(page.activeElement));
      root.toggleAttribute(TYPING, typing);
      // The phone's bar can outlive the typing (Bernardo, Jan 2, 2027: keyboard gone, the bar still over the publish
      // dot, its tick dead), and a page cannot see it. So once a field has been typed in, the chip keeps clear of
      // where that bar hangs for as long as this page is up.
      if (typing) root.setAttribute(TYPED, "");
      // The canvas's page wears the mark too: its Back to top dot sits over the chip and goes up with it
      // (Bernardo, Jan 2, 2027: the lifted chip lay on that dot).
      if (root.hasAttribute(TYPED)) for (const page of pages) page.documentElement.setAttribute(TYPED, "");
    };
    const soon = () => void (frame ||= requestAnimationFrame(read));
    for (const page of pages) {
      // On their way down: something in the page may stop them on their way up.
      page.addEventListener("focusin", soon, true);
      page.addEventListener("focusout", soon, true);
    }
    soon();
    return () => {
      cancelAnimationFrame(frame);
      for (const page of pages) {
        page.removeEventListener("focusin", soon, true);
        page.removeEventListener("focusout", soon, true);
      }
      // TYPED stays: the phone's bar does not know the chip was drawn again.
      root.removeAttribute(TYPING);
    };
  }, [canvas]);
}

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

/** The room a phone's own Cut, Copy, Paste bar takes beside selected words, with its air. A measure by eye of iOS 26's. */
export const CALLOUT = 56;

/**
 * Where the text tools go while words are selected on a touch screen (Bernardo, Jan 2, 2027: his phone's own Cut,
 * Copy, Paste bar lay over the tools). The phone hangs that bar right beside the selected words, under them or over
 * them, and a page can neither move it nor learn where it is. So the tools leave the words' side altogether: docked at
 * the top of the part in view, or, when the words are so near the top that the tools would lie on them, at its foot,
 * just over the keyboard. `from` is the top of the selected words, `room` what the tools need. The phone's bar may
 * hang over the words, so the top is taken only with room for that bar under the tools too.
 */
export function selectionAnchor(from: number, room: number, span: Span): { top: number; height: number; docked: true; at: "roof" | "floor" } {
  if (from - room - CALLOUT >= span.roof) return { top: span.roof, height: 0, docked: true, at: "roof" };
  return { top: span.floor, height: 0, docked: true, at: "floor" };
}

/**
 * Tells a phone that typing is over (Bernardo, Jan 2, 2027: after a tap outside the field the keyboard went but his
 * iPhone's arrows-and-tick bar stayed over the window's foot, and its tick did nothing). The field in the canvas has
 * lost focus already. Here the frame that holds the canvas loses it too, and a field nobody can type in takes focus
 * in this window and gives it up in the same breath: the phone ends a typing session when focus moves to a new field
 * and leaves it. Does nothing with a mouse. Not proven on a phone: no browser here has a phone's keyboard.
 */
export function endTouchTyping(canvas?: Document | null) {
  if (!window.matchMedia?.(TOUCH).matches) return;
  if (canvas && canvas !== document) (canvas.defaultView?.frameElement as HTMLElement | null)?.blur?.();
  const rest = document.createElement("input");
  rest.readOnly = true;
  rest.tabIndex = -1;
  rest.setAttribute("inputmode", "none");
  rest.setAttribute("aria-hidden", "true");
  rest.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none";
  // A phone zooms into a field whose letters are under 16px.
  rest.style.fontSize = "16px";
  document.body.append(rest);
  // A control of this window that had focus (the walk's Next, with a keyboard on a tablet) gets it back.
  const held = document.activeElement as HTMLElement | null;
  rest.focus({ preventScroll: true });
  rest.blur();
  rest.remove();
  if (held && held !== document.body && held.tagName !== "IFRAME" && !isTypedIn(held)) held.focus?.({ preventScroll: true });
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
