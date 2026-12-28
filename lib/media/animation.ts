import "./in-memory";
import sharp from "sharp";
import { WIDTHS } from "./names";

/** An animation's frames: quality 80 at effort 2, which keeps a long one inside an upload's time. */
export const MOVING = { quality: 80, effort: 2 } as const;
/** The long edge of the largest size kept (./image's MAX_EDGE). */
const EDGE = 2560;

/**
 * How much animation the site takes (Bernardo, Dec 28, 2026: a 202 frame screen recording was refused under the old
 * 200 megapixel cap on its frames as dropped). Two things bound it on the server, a function with 2 GB and 300 s:
 * - time: every frame is read and written once for each size, so the frames as dropped count, up to 600 megapixels;
 * - memory: a smaller size is held whole while it is made, 4 bytes a pixel, so the largest one made counts, up to 250
 *   megapixels (1 GB). The full size is written as it is read and holds next to nothing, unless it is over 2560 wide
 *   and must be made smaller too.
 */
export const MAX_ANIMATION_PIXELS = 600_000_000;
export const MAX_RESIZED_PIXELS = 250_000_000;

/** The frame's size once its long edge is brought inside 2560. */
function based(width: number, height: number) {
  const scale = Math.min(1, EDGE / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale), resized: scale < 1 };
}

/** Whether an animation of `frames` frames, each width by height as dropped, can be prepared. */
export function animationFits(width: number, height: number, frames: number): boolean {
  if (width * height * frames > MAX_ANIMATION_PIXELS) return false;
  const base = based(width, height);
  const made = [...(base.resized ? [base.width] : []), ...WIDTHS.filter((w) => w < base.width)];
  const largest = Math.max(0, ...made);
  return largest * Math.round((base.height * largest) / base.width) * frames <= MAX_RESIZED_PIXELS;
}

/** One animation at a time in this process: two uploads, or two missing copies asked for at once, never hold their frames together. */
let line: Promise<unknown> = Promise.resolve();
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  const mine = line.then(work, work);
  line = mine.catch(() => {});
  return mine;
}

/** About 16 megapixels of frames are read at a time (64 MB). */
const AT_A_TIME = 16_000_000;

/**
 * An animated GIF or WebP as one animated WebP `width` pixels wide at most, every frame, its timing and its loop kept.
 * At its own width it is written as it is read. Made smaller, sharp would hold every frame at full size (4 bytes a
 * pixel: 1.3 GB for 202 frames at 1590 by 990), so the frames are read a few at a time, made smaller, and only the
 * small ones are held until the file is written.
 */
export function animationAt(input: Buffer, width: number): Promise<{ data: Buffer; width: number; height: number }> {
  return inTurn(async () => {
    const meta = await sharp(input, { animated: true, limitInputPixels: false }).metadata();
    const frames = meta.pages ?? 1;
    const from = { width: meta.width, height: meta.pageHeight ?? Math.round(meta.height / frames) };
    if (width >= from.width) {
      const out = await sharp(input, { animated: true, limitInputPixels: false }).webp(MOVING).toBuffer();
      return { data: out, ...from };
    }
    const height = Math.max(1, Math.round((from.height * width) / from.width));
    const frame = width * height * 4;
    const all = Buffer.allocUnsafe(frame * frames);
    const step = Math.max(1, Math.floor(AT_A_TIME / (from.width * from.height)));
    for (let start = 0; start < frames; start += step) {
      const count = Math.min(step, frames - start);
      const some = await sharp(input, { page: start, pages: count, limitInputPixels: false }).resize({ width, height, fit: "fill" }).ensureAlpha().raw().toBuffer();
      if (some.length !== frame * count) throw new Error(`frames ${start} to ${start + count - 1} came back as ${some.length} bytes, not ${frame * count}`);
      some.copy(all, frame * start);
    }
    const data = await sharp(all, { raw: { width, height: height * frames, channels: 4, pageHeight: height }, limitInputPixels: false })
      .webp({ ...MOVING, ...(meta.delay ? { delay: meta.delay } : {}), loop: meta.loop ?? 0 })
      .toBuffer();
    return { data, width, height };
  });
}
