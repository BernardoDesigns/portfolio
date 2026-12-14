/**
 * Puck saves an inline field's innerText, and innerText applies CSS text-transform: an uppercase headline, eyebrow or
 * metric would store capitals. On the edit canvas only, a field's innerText is read with the transform off for that one
 * read, so Puck saves (and compares against) the text as typed while the page keeps showing it in capitals. The style
 * is put back before anything paints, so nothing flickers. Returns the undo.
 */
export function trueCase(canvas: Document): () => void {
  const view = canvas.defaultView as (Window & typeof globalThis) | null;
  if (!view) return () => {};
  const proto = view.HTMLElement.prototype;
  const native = Object.getOwnPropertyDescriptor(proto, "innerText");
  if (!native?.get || !native.set) return () => {};
  const read = native.get;
  Object.defineProperty(proto, "innerText", {
    configurable: true,
    enumerable: native.enumerable,
    set: native.set,
    get(this: HTMLElement) {
      if (!this.isContentEditable || !this.closest("[data-edit-canvas]")) return read.call(this);
      if (view.getComputedStyle(this).textTransform === "none") return read.call(this);
      const before = this.style.getPropertyValue("text-transform");
      const priority = this.style.getPropertyPriority("text-transform");
      this.style.setProperty("text-transform", "none", "important");
      try {
        return read.call(this);
      } finally {
        if (before) this.style.setProperty("text-transform", before, priority);
        else this.style.removeProperty("text-transform");
        if (this.getAttribute("style") === "") this.removeAttribute("style");
      }
    },
  });
  return () => Object.defineProperty(proto, "innerText", native);
}
