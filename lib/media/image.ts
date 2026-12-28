import { createHash } from "node:crypto";
import "./in-memory";
import sharp from "sharp";
import { MAX_UPLOAD_BYTES, tooBigMessage } from "./limits";
import { MAX_ANIMATION_PIXELS, MOVING } from "./variants";

export { MAX_UPLOAD_BYTES };
export const MAX_EDGE = 2560;
/** 100 megapixels (10,000 × 10,000): more than any camera or screenshot, less than a decompression bomb. */
export const MAX_PIXELS = 100_000_000;

export type Processed = { bytes: Buffer; name: string; width: number; height: number };

/** A refusal in words the editor shows as is. */
export class MediaError extends Error {
  override name = "MediaError";
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const isAnimatedPng = (bytes: Buffer) => {
  const actl = bytes.indexOf("acTL");
  return actl !== -1 && actl < bytes.indexOf("IDAT");
};

export const tooBig = (bytes: number, cap = MAX_UPLOAD_BYTES) => new MediaError(tooBigMessage(bytes, cap), 413);

/**
 * An animation (a GIF or an animated WebP; Bernardo, Dec 26, 2026: image blocks take animated GIFs) keeps moving: every
 * frame is re-encoded into one animated WebP, long edge at most 2560px, named <hash>-anim.webp (lib/media/names).
 * A GIF of one frame is a still like any other.
 */
async function processAnimation(input: Buffer, width: number, height: number, frames: number): Promise<Processed> {
  if (width * height * frames > MAX_ANIMATION_PIXELS) {
    throw new MediaError(`That animation is ${width} × ${height} pixels and ${frames} frames. That is too much to play on a page: make it shorter or smaller, or use a Video block.`, 413);
  }
  const out = await sharp(input, { animated: true, limitInputPixels: MAX_ANIMATION_PIXELS })
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
    .webp(MOVING)
    .toBuffer({ resolveWithObject: true })
    .catch(() => {
      throw new MediaError("That animation couldn't be read all the way through. Try exporting it again.", 422);
    });
  const hash = createHash("sha256").update(out.data).digest("hex").slice(0, 24);
  return { bytes: out.data, name: `${hash}-anim.webp`, width: out.info.width, height: out.info.pageHeight ?? Math.round(out.info.height / frames) };
}

/**
 * Checks the file is a JPEG, PNG, WebP, AVIF or GIF by its own bytes (not its name or the browser's word), then re-encodes:
 * turned upright, long edge at most 2560px, metadata (EXIF, GPS) dropped. Output is WebP q85 (lib/media/variants makes the
 * smaller and AVIF copies). An animated GIF or WebP goes to processAnimation; an animated PNG and a still over 100 megapixels
 * are refused. The name is a hash of the output,
 * so the same image uploaded twice is stored once.
 */
export async function processImage(input: Buffer, cap = MAX_UPLOAD_BYTES): Promise<Processed> {
  if (input.length > cap) throw tooBig(input.length, cap);
  const meta = await sharp(input).metadata().catch(() => null);
  const format = meta?.format === "heif" && meta.compression === "av1" ? "avif" : meta?.format;
  if (!meta || !format || !["jpeg", "png", "webp", "avif", "gif"].includes(format)) {
    throw new MediaError("That isn't an image this site takes. Use a JPEG, PNG, WebP, AVIF or GIF.", 415);
  }
  // sharp counts the frames of an animated WebP or GIF, not of an APNG: that one is known by its acTL chunk before IDAT.
  if (format === "png" && isAnimatedPng(input)) throw new MediaError("That is an animated PNG, which this site can't play. Export it as a GIF, or use a Video block.", 415);
  if ((meta.pages ?? 1) > 1) {
    if (format !== "gif" && format !== "webp") throw new MediaError("That image has several pages. Export one of them, or use a GIF.", 415);
    return processAnimation(input, meta.width, meta.pageHeight ?? meta.height, meta.pages!);
  }
  if (meta.width * meta.height > MAX_PIXELS) {
    throw new MediaError(`That image is ${meta.width} × ${meta.height} pixels. Images can be up to 100 megapixels.`, 413);
  }
  const base = sharp(input, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });

  const encode = async () => ({ out: await base.webp({ quality: 85 }).toBuffer({ resolveWithObject: true }), ext: "webp" });
  // The header read fine but the pixels didn't: an export cut short or damaged. Anything else is ours, and stays a 500.
  const { out, ext } = await encode().catch((error: unknown) => {
    if (!(error instanceof Error && /read error|premature end|corrupt|unable to parse|truncated/i.test(error.message))) throw error;
    throw new MediaError("That image couldn't be read all the way through. Try exporting it again.", 422);
  });
  const hash = createHash("sha256").update(out.data).digest("hex").slice(0, 24);
  return { bytes: out.data, name: `${hash}.${ext}`, width: out.info.width, height: out.info.height };
}
