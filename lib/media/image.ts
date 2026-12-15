import { createHash } from "node:crypto";
import sharp from "sharp";
import { MAX_UPLOAD_BYTES, tooBigMessage } from "./limits";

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
 * Checks the file is a JPEG, PNG, WebP or AVIF by its own bytes (not its name or the browser's word), then re-encodes:
 * turned upright, long edge at most 2560px, metadata (EXIF, GPS) dropped. Output is WebP q85 (lib/media/variants makes the
 * smaller and AVIF copies). Animated images and ones over 100 megapixels are refused. The name is a hash of the output,
 * so the same image uploaded twice is stored once.
 */
export async function processImage(input: Buffer, cap = MAX_UPLOAD_BYTES): Promise<Processed> {
  if (input.length > cap) throw tooBig(input.length, cap);
  const meta = await sharp(input).metadata().catch(() => null);
  const format = meta?.format === "heif" && meta.compression === "av1" ? "avif" : meta?.format;
  if (!meta || !format || !["jpeg", "png", "webp", "avif"].includes(format)) {
    throw new MediaError("That isn't an image this site takes. Use a JPEG, PNG, WebP or AVIF.", 415);
  }
  // sharp counts the frames of an animated WebP or GIF, not of an APNG: that one is known by its acTL chunk before IDAT.
  if ((meta.pages ?? 1) > 1 || (format === "png" && isAnimatedPng(input))) throw new MediaError("That image is animated, and pages show stills. Export one frame, or use a Video block.", 415);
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
