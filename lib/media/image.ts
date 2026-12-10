import { createHash } from "node:crypto";
import sharp from "sharp";

/** The cap is on what the person picks, before re-encoding. */
export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_EDGE = 2560;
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

export const tooBig = (bytes: number) =>
  new MediaError(`That file is ${(bytes / 1024 / 1024).toFixed(1)} MB. Images can be up to 8 MB.`, 413);

/**
 * Checks the file is a JPEG, PNG, WebP or AVIF by its own bytes (not its name or the browser's word), then re-encodes:
 * turned upright, long edge at most 2560px, metadata (EXIF, GPS) dropped. Output is WebP q85, except a PNG that stays
 * under 1 MB losslessly. The name is a hash of the output, so the same image uploaded twice is stored once.
 */
export async function processImage(input: Buffer): Promise<Processed> {
  if (input.length > MAX_UPLOAD_BYTES) throw tooBig(input.length);
  const meta = await sharp(input).metadata().catch(() => null);
  const format = meta?.format === "heif" && meta.compression === "av1" ? "avif" : meta?.format;
  if (!format || !["jpeg", "png", "webp", "avif"].includes(format)) {
    throw new MediaError("That isn't an image this site takes. Use a JPEG, PNG, WebP or AVIF.", 415);
  }
  const base = sharp(input).rotate().resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true });

  let out = format === "png" ? await base.clone().png({ compressionLevel: 9 }).toBuffer({ resolveWithObject: true }) : null;
  let ext = "png";
  if (!out || out.data.length > FLAT_PNG_BYTES) {
    out = await base.webp({ quality: 85 }).toBuffer({ resolveWithObject: true });
    ext = "webp";
  }
  const hash = createHash("sha256").update(out.data).digest("hex").slice(0, 24);
  return { bytes: out.data, name: `${hash}.${ext}`, width: out.info.width, height: out.info.height };
}
