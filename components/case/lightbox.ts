/**
 * The lightbox's arithmetic (Bernardo, Dec 28, 2026: "Grows in place"). No DOM here: sizes in, sizes out, so the
 * numbers can be tested without a browser. Lightbox.tsx reads the pointer and writes the transforms.
 *
 * The open image is laid out at its fitted size, centered on the stage, and everything after that is one transform:
 * a scale and a shift of its center from the stage's center.
 */

/** The three steps a click walks through, and the far end of a wheel or a pinch. */
export const STEPS = [1, 2, 4] as const;
export const MAX = STEPS[STEPS.length - 1];
/** How close a free zoom (wheel, pinch) must be to a step for that step to read as the one it is on. */
export const NEAR = 0.05;

/** An image that would zoom by less than this is offered no zoom: it is already drawn nearly pixel for pixel. */
export const LEAST = 1.25;
/** A step this close under the last one is left out, so two steps never look alike. */
const CLEAR = 0.75;

export type Size = { width: number; height: number };
export type Box = { left: number; top: number; width: number; height: number };
export type View = { scale: number; x: number; y: number };

export const FIT: View = { scale: 1, x: 0, y: 0 };

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/**
 * The image at 1×: whole inside the stage, and never drawn larger than its own pixels, so a small file is not
 * blown up soft before anyone has asked to zoom.
 */
export function fitted(natural: Size, stage: Size): Size {
  if (!(natural.width > 0) || !(natural.height > 0) || !(stage.width > 0) || !(stage.height > 0)) return { width: 0, height: 0 };
  const by = Math.min(1, stage.width / natural.width, stage.height / natural.height);
  return { width: natural.width * by, height: natural.height * by };
}

/**
 * How far an image zooms: until one of the file's pixels fills one of the page's, and never past MAX. Past that there
 * is nothing more in the file, only blur (Bernardo, Dec 29, 2026: a slide 878 pixels wide, 4× on a phone, was fuzzy).
 * `natural` is the file's size and `image` the size it is laid out at. 1 means no zoom at all.
 */
export function reachOf(natural: Size, image: Size): number {
  if (!(natural.width > 0) || !(image.width > 0)) return MAX;
  const reach = Math.min(MAX, natural.width / image.width);
  return reach < LEAST ? 1 : reach;
}

/** The steps of an image that zooms to `reach`: the usual ones well short of it, then `reach` itself. One step is no zoom. */
export function stepsFor(reach: number): number[] {
  if (!(reach > 1)) return [1];
  // Fit is always the first step, whatever the reach: without it a click had no way back.
  return [1, ...STEPS.filter((step) => step > 1 && step < reach * CLEAR), reach];
}

/** A step as its button says it: "2×", "2.3×". */
export const stepWords = (step: number) => `${Math.round(step * 10) / 10}×`;

/** Keeps a view inside its limits: 1 to `max`, and no edge of the image pulled inside the stage while it is larger. */
export function held(view: View, image: Size, stage: Size, max: number = MAX): View {
  const scale = clamp(view.scale, 1, max);
  if (scale <= 1 + 1e-3) return FIT;
  const reachX = Math.max(0, (image.width * scale - stage.width) / 2);
  const reachY = Math.max(0, (image.height * scale - stage.height) / 2);
  return { scale, x: clamp(view.x, -reachX, reachX), y: clamp(view.y, -reachY, reachY) };
}

/**
 * Zooms to `scale` keeping the spot under the pointer where it is. `at` is the pointer measured from the stage's
 * center; left out, the middle of the stage.
 */
export function zoomed(view: View, scale: number, image: Size, stage: Size, at = { x: 0, y: 0 }, max: number = MAX): View {
  const to = clamp(scale, 1, max);
  return held({ scale: to, x: at.x - ((at.x - view.x) / view.scale) * to, y: at.y - ((at.y - view.y) / view.scale) * to }, image, stage, max);
}

export type Wheel = { deltaX: number; deltaY: number; deltaMode: number; ctrlKey: boolean; metaKey: boolean };

/**
 * What a wheel event asks of the open image (Bernardo, Dec 29, 2026: "zoom works but pan does not when a user has
 * zoomed in"). Two fingers swiping on a trackpad, a wheel's notches and a trackpad's pinch all arrive as wheel events:
 * - with Ctrl or Command held it zooms (a pinch arrives as a wheel with Ctrl held): `zoom` is the scale's factor;
 * - anything else moves the image by `x` and `y`, the way the same wheel or swipe scrolls a page.
 * Nothing is guessed about the device: a wheel's notch and a swipe send the same event, and what each browser puts in
 * it differs. Deltas in lines (Firefox's wheel) or pages are turned into pixels first.
 */
export function wheelMove(event: Wheel, page: number): { zoom: number } | { x: number; y: number } {
  const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? page : 1;
  // One event zooms by a quarter at most: a pinch sends many small ones, a wheel's notch with Ctrl one of a hundred pixels.
  if (event.ctrlKey || event.metaKey) return { zoom: Math.exp(clamp(-event.deltaY * unit * (event.ctrlKey ? 0.01 : 0.002), -0.25, 0.25)) };
  return { x: -event.deltaX * unit || 0, y: -event.deltaY * unit || 0 };
}

/** The step a click on the image goes to: the next one up, and from the last back to fit. */
export function nextStep(scale: number, steps: readonly number[] = STEPS): number {
  return steps.find((step) => step > scale + NEAR) ?? steps[0];
}

/** The step a view is on, or undefined between two (a wheel or a pinch stops anywhere). */
export function stepOf(scale: number, steps: readonly number[] = STEPS): number | undefined {
  return steps.find((step) => Math.abs(step - scale) < NEAR);
}

/** Plus and minus keys: the next step up or down from wherever the view is. */
export function stepBy(scale: number, by: 1 | -1, steps: readonly number[] = STEPS): number {
  if (by > 0) return steps.find((step) => step > scale + NEAR) ?? steps[steps.length - 1];
  return [...steps].reverse().find((step) => step < scale - NEAR) ?? steps[0];
}

/**
 * Where an image is really drawn inside its element's box. A block image fills its box (cropped when the box has a
 * shape of its own), a slide is whole inside it with air around: the air is not the image.
 */
export function drawn(box: Box, natural: Size, fit: string): Box {
  if (!(natural.width > 0) || !(natural.height > 0) || !(box.width > 0) || !(box.height > 0)) return box;
  const ratio = natural.width / natural.height;
  const wide = box.width / box.height > ratio;
  // contain: the side that runs out first sets the size. cover: the other one does.
  const byHeight = fit === "contain" ? wide : fit === "cover" ? !wide : undefined;
  if (byHeight === undefined) return box;
  const width = byHeight ? box.height * ratio : box.width;
  const height = byHeight ? box.height : box.width / ratio;
  return { left: box.left + (box.width - width) / 2, top: box.top + (box.height - height) / 2, width, height };
}

/**
 * The view that lays the open image exactly over the small one on the page: where it grows from, and where it goes
 * back to. `from` is the small image as drawn, `stage` the stage's box, both in window coordinates.
 */
export function seat(from: Box, image: Size, stage: Box): View {
  if (!(image.width > 0)) return FIT;
  return {
    scale: from.width / image.width,
    x: from.left + from.width / 2 - (stage.left + stage.width / 2),
    y: from.top + from.height / 2 - (stage.top + stage.height / 2),
  };
}

/** The transform for a view, for an image laid out at `image` with its top left on the stage's center. */
export function transformOf(view: View, image: Size): string {
  const x = view.x - (image.width * view.scale) / 2;
  const y = view.y - (image.height * view.scale) / 2;
  return `translate(${round(x)}px, ${round(y)}px) scale(${round(view.scale, 4)})`;
}

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;

/** What the pill says over the open image: what the next click does. Nothing over one with no zoom: a click does nothing. */
export function pillWords(open: boolean, scale: number, steps: readonly number[] = STEPS): "Click to enlarge" | "Click to zoom" | "Click to fit" | "" {
  if (!open) return "Click to enlarge";
  if (steps.length < 2) return "";
  return nextStep(scale, steps) > scale ? "Click to zoom" : "Click to fit";
}

/** The pill's width for its words: the mono's 7.2px a letter at 12px, and the air "Click to open" has (136px for 13). */
export function pillWidth(words: string): number {
  return Math.round(words.length * 7.2 + 42);
}

/** A slide show's real slides from the cells in its scroller: with the loop's two copies on, the first and last cells are copies. */
export function realSlides<T>(cells: T[], count: number): T[] {
  return cells.length === count + 2 ? cells.slice(1, -1) : cells.slice(0, count);
}
