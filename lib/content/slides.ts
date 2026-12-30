/** A slide show holds this many images at most: past it the pips stop reading as a count. */
export const MAX_SLIDES = 12;
/** Publish asks for this many: one image is an Image block. */
export const MIN_SLIDES = 2;

/** The widest a slide show's box is drawn by default against its height: a tall first image would make a tower. */
const TALLEST = 4 / 3;

/**
 * The shape of a slide show's box (width over height) while its corner points have set none: the first image's own,
 * never taller than 4 to 3. Every image is shown whole inside it, so the page holds still as the images change.
 */
export function slideBoxShape(slides: readonly { image?: { width?: number; height?: number } }[]): number {
  const { width, height } = slides[0]?.image ?? {};
  const own = width && height && width > 1 && height > 1 ? width / height : 16 / 9;
  return Math.max(TALLEST, own);
}

/**
 * The box's shape on a phone (Bernardo, Dec 30, 2026: slides "showing up so small on mobile"). The box's own shape is
 * set for a desktop's width, where a wide box holds a tall image at a fair size. On a phone the same wide box is a
 * short strip and a tall image inside it a third of the screen. So there the box grows as tall as every image in it can
 * use: the shape of its widest image, when even that one is taller than the box. Only the public page uses it, in an
 * upright window, and the stylesheet stops the box at 85% of the screen's height (docs/specs/slide-show-phone-size.md).
 * A show that mixes wide and tall images keeps its own shape: a box as tall as the tallest would leave the wide ones
 * with empty bands above and below (seen on the Atelier study, and not built).
 * Never wider than the box's own shape, and the same number when there is nothing to gain.
 */
export function slidePhoneShape(slides: readonly { image?: { width?: number; height?: number } }[], box: number): number {
  const own = slides.flatMap(({ image }) => (image?.width && image.height && image.width > 1 && image.height > 1 ? [image.width / image.height] : []));
  if (!own.length || own.length < slides.length) return box;
  return Math.round(Math.min(box, Math.max(...own)) * 10000) / 10000;
}
