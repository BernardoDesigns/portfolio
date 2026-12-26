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
