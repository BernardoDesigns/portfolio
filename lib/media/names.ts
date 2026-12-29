/**
 * How an upload's files are named, with no image code, so the stores, publish and the page renderer can all share it.
 *
 * An upload is one base file, <hash>.webp (or <hash>.png from before Dec 14 2026), at most 3840px on its long edge
 * (2560px until Dec 29, 2026, when Bernardo asked for a larger file kept for the enlarged view).
 * Beside it sit smaller copies for phones and laptops, and AVIF versions for browsers that read it:
 *   <hash>.avif            the base, as AVIF
 *   <hash>-<w>.avif/.webp  at each width in WIDTHS that is smaller than the base
 * Content only ever names the base (src) and its width; every other name follows from those two.
 *
 * An animation (a GIF or an animated WebP, Bernardo, Dec 26, 2026) is one animated WebP, <hash>-anim.webp, and says so
 * in its name, so everything that follows from a name knows it moves. It has no AVIF: the encoder writes no animated
 * AVIF, and a still one would be picked first and stop the motion. Beside it:
 *   <hash>-anim-<w>.webp     the animation at each smaller width
 *   <hash>-anim-still.webp   its first frame, for a visitor who asked their device for less motion
 */
export const WIDTHS = [640, 1024, 1600, 2560] as const;
/**
 * The widest file a page draws. A base wider than this is for the enlarged view alone, which opens `src` itself:
 * a page's srcset stops at the 2560 copy, so no page grew heavier the day larger files were kept.
 */
export const PAGE_EDGE = 2560;

const NAME = /^([0-9a-f]{24})(-anim)?(?:-(640|1024|1600|2560|still))?\.(webp|png|avif)$/;

export type MediaName = { hash: string; width: number | null; ext: "webp" | "png" | "avif"; animated: boolean; still: boolean };

export function parseMediaName(name: string): MediaName | null {
  const match = NAME.exec(name);
  if (!match) return null;
  const [, hash, anim, step, ext] = match;
  const animated = Boolean(anim);
  const still = step === "still";
  // Copies are WebP or AVIF only: a PNG is only ever a base. An animation and its files are WebP only.
  if (step && ext === "png") return null;
  if (animated ? ext !== "webp" : still) return null;
  return { hash, width: step && !still ? Number(step) : null, ext: ext as MediaName["ext"], animated, still };
}

/** A media file's name as lib/media makes it, and nothing else, so no name can walk out of its folder. */
export const isMediaName = (name: string) => parseMediaName(name) !== null;

/** A file content can name as a src: the base, not a copy. */
export function isBaseName(name: string) {
  const parsed = parseMediaName(name);
  return parsed !== null && parsed.width === null && !parsed.still && parsed.ext !== "avif";
}

/** Whether a base's name says it is an animation. */
export const isAnimatedName = (name: string) => parseMediaName(name)?.animated === true;

/** The base's names a copy can come from, most likely first. */
export const baseNamesOf = (name: string) => {
  const parsed = parseMediaName(name);
  if (!parsed) return [];
  return parsed.animated ? [`${parsed.hash}-anim.webp`] : [`${parsed.hash}.webp`, `${parsed.hash}.png`];
};

const smaller = (width: number) => WIDTHS.filter((w) => w < width);

/** The base and every copy that goes with it, for a base `width` pixels wide. An unknown width gets no resized copies. */
export function mediaFamily(name: string, width: number): string[] {
  const parsed = parseMediaName(name);
  if (!parsed || !isBaseName(name)) return [];
  const { hash } = parsed;
  if (parsed.animated) return [name, `${hash}-anim-still.webp`, ...smaller(width).map((w) => `${hash}-anim-${w}.webp`)];
  return [name, `${hash}.avif`, ...smaller(width).flatMap((w) => [`${hash}-${w}.avif`, `${hash}-${w}.webp`])];
}

/** `still` is an animation's first frame, and only an animation has one; an animation has no AVIF. */
export type SrcSets = { avif: string; webp: string; still?: string };

/**
 * srcset strings for an uploaded image (/media/<slug>/<base>) that is `width` pixels wide, or null for anything else
 * (an https image, a path that isn't an upload, an unknown width). The base itself is the largest WebP, unless it is
 * wider than PAGE_EDGE: then the 2560 copy is, and the base waits for the enlarged view.
 */
export function srcSets(src: string, width: number): SrcSets | null {
  const match = /^(\/media\/[a-z0-9-]+\/)([^/]+)$/.exec(src);
  if (!match || !(width > 0) || !isBaseName(match[2])) return null;
  const [, dir, name] = match;
  const { hash, animated } = parseMediaName(name)!;
  const steps = smaller(width);
  if (animated) return { avif: "", webp: [...steps.map((w) => `${dir}${hash}-anim-${w}.webp ${w}w`), `${src} ${width}w`].join(", "), still: `${dir}${hash}-anim-still.webp` };
  const whole = width <= PAGE_EDGE;
  return {
    avif: [...steps.map((w) => `${dir}${hash}-${w}.avif ${w}w`), ...(whole ? [`${dir}${hash}.avif ${width}w`] : [])].join(", "),
    webp: [...steps.map((w) => `${dir}${hash}-${w}.webp ${w}w`), ...(whole ? [`${src} ${width}w`] : [])].join(", "),
  };
}

export const mediaType = (name: string) =>
  name.endsWith(".png") ? "image/png" : name.endsWith(".avif") ? "image/avif" : "image/webp";
