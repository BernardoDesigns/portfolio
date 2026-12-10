import { createHash } from "node:crypto";
import sharp from "sharp";
import { MAX_UPLOAD_BYTES, tooBigMessage } from "./limits";

export { MAX_UPLOAD_BYTES };
export const MAX_EDGE = 2560;
/** 100 megapixels (10,000 × 10,000): more than any camera or screenshot, less than a decompression bomb. */
const MAX_PIXELS = 100_000_000;
/** A PNG that stays lossless under this, at the capped size, is flat (a UI screenshot, a diagram) and stays PNG. */
const FLAT_PNG_BYTES = 1_000_000;

export type Processed = { bytes: Buffer; name: string; width: number; height: number };

/** A refusal in words the editor shows as is. */
export class MediaError extends Error {
  override name = "MediaError";
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export const tooBig = (bytes: number) => new MediaError(tooBigMessage(bytes), 413);

/**
 * Checks the file is a JPEG, PNG, WebP or AVIF by its own bytes (not its name or the browser's word), then re-encodes:
 * turned upright, long edge at most 2560px, metadata (EXIF, GPS) dropped. Output is WebP q85, except a PNG that stays
 * under 1 MB losslessly. Animated images and ones over 100 megapixels are refused. The name is a hash of the output, so the same image uploaded twice is stored once.
 */
export async function processImage(input: Buffer): Promise<Processed> {
  if (input.length > MAX_UPLOAD_BYTES) throw tooBig(input.length);
  const meta = await sharp(input).metadata().catch(() => null);
  const format = meta?.format === "heif" && meta.compression === "av1" ? "avif" : meta?.format;
  if (!meta || !format || !["jpeg", "png", "webp", "avif"].includes(format)) {
    throw new MediaError("That isn't an image this site takes. Use a JPEG, PNG, WebP or AVIF.", 415);
  }
  if ((meta.pages ?? 1) > 1) throw new MediaError("That image is animated, and pages show stills. Export one frame, or use a Video block.", 415);
  if (meta.width * meta.height > MAX_PIXELS) {
    throw new MediaError(`That image is ${meta.width} × ${meta.height} pixels. Images can be up to 100 megapixels.`, 413);
  }
  const base = sharp(input, { limitInputPixels: MAX_PIXELS })
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });

  const encode = async () => {
    const png = format === "png" ? await base.clone().png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true }) : null;
    if (png && png.data.length <= FLAT_PNG_BYTES) return { out: png, ext: "png" };
    return { out: await base.webp({ quality: 85 }).toBuffer({ resolveWithObject: true }), ext: "webp" };
  };
  // The header read fine but the pixels didn't: usually an export cut short.
  const { out, ext } = await encode().catch(() => {
    throw new MediaError("That image couldn't be read all the way through. Try exporting it again.", 422);
  });
  const hash = createHash("sha256").update(out.data).digest("hex").slice(0, 24);
  return { bytes: out.data, name: `${hash}.${ext}`, width: out.info.width, height: out.info.height };
}
