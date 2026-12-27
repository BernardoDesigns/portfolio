/**
 * How far a wheel event would scroll the canvas page up or down, in px, or 0 when it is not the page's to scroll: a
 * pinch, a sideways swipe, one already taken, or one over something inside the page that scrolls that way itself.
 */
export function wheelScroll(event: Pick<WheelEvent, "deltaX" | "deltaY" | "deltaMode" | "ctrlKey" | "metaKey" | "defaultPrevented" | "target">, canvas: Document): number {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return 0;
  const view = canvas.defaultView;
  if (!view) return 0;
  for (let el = event.target as Element | null; el && el !== canvas.body && el !== canvas.documentElement; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(view.getComputedStyle(el).overflowY)) return 0;
  }
  // Lines and pages, where a mouse reports those, as the browser counts them.
  return event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? view.innerHeight : 1);
}
