/**
 * How an upload's files are named, with no image code, so the stores, publish and the page renderer can all share it.
 *
 * An upload is one base file, <hash>.webp (or <hash>.png from before Dec 14 2026), at most 2560px on its long edge.
 * Beside it sit smaller copies for phones and laptops, and AVIF versions for browsers that read it:
 *   <hash>.avif            the base, as AVIF
 *   <hash>-<w>.avif/.webp  at each width in WIDTHS that is smaller than the base
 * Content only ever names the base (src) and its width; every other name follows from those two.
 */
export const WIDTHS = [640, 1024, 1600] as const;

const NAME = /^([0-9a-f]{24})(?:-(640|1024|1600))?\.(webp|png|avif)$/;

export type MediaName = { hash: string; width: number | null; ext: "webp" | "png" | "avif" };

export function parseMediaName(name: string): MediaName | null {
  const match = NAME.exec(name);
  if (!match) return null;
  const [, hash, width, ext] = match;
  // Copies are WebP or AVIF only: a PNG is only ever a base.
  if (width && ext === "png") return null;
  return { hash, width: width ? Number(width) : null, ext: ext as MediaName["ext"] };
}

/** A media file's name as lib/media makes it, and nothing else, so no name can walk out of its folder. */
export const isMediaName = (name: string) => parseMediaName(name) !== null;

/** A file content can name as a src: the base, not a copy. */
export function isBaseName(name: string) {
  const parsed = parseMediaName(name);
  return parsed !== null && parsed.width === null && parsed.ext !== "avif";
}

/** The base's names a copy can come from, most likely first. */
export const baseNamesOf = (name: string) => {
  const parsed = parseMediaName(name);
  return parsed ? [`${parsed.hash}.webp`, `${parsed.hash}.png`] : [];
};

const smaller = (width: number) => WIDTHS.filter((w) => w < width);

/** The base and every copy that goes with it, for a base `width` pixels wide. An unknown width gets no resized copies. */
export function mediaFamily(name: string, width: number): string[] {
  const parsed = parseMediaName(name);
  if (!parsed || !isBaseName(name)) return [];
  const { hash } = parsed;
  return [name, `${hash}.avif`, ...smaller(width).flatMap((w) => [`${hash}-${w}.avif`, `${hash}-${w}.webp`])];
}

export type SrcSets = { avif: string; webp: string };

/**
 * srcset strings for an uploaded image (/media/<slug>/<base>) that is `width` pixels wide, or null for anything else
 * (an https image, a path that isn't an upload, an unknown width). The base itself is the largest WebP.
 */
export function srcSets(src: string, width: number): SrcSets | null {
  const match = /^(\/media\/[a-z0-9-]+\/)([^/]+)$/.exec(src);
  if (!match || !(width > 0) || !isBaseName(match[2])) return null;
  const [, dir, name] = match;
  const { hash } = parseMediaName(name)!;
  const steps = smaller(width);
  return {
    avif: [...steps.map((w) => `${dir}${hash}-${w}.avif ${w}w`), `${dir}${hash}.avif ${width}w`].join(", "),
    webp: [...steps.map((w) => `${dir}${hash}-${w}.webp ${w}w`), `${src} ${width}w`].join(", "),
  };
}

export const mediaType = (name: string) =>
  name.endsWith(".png") ? "image/png" : name.endsWith(".avif") ? "image/avif" : "image/webp";
