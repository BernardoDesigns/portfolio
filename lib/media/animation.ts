import "./in-memory";
import sharp from "sharp";
import { WIDTHS } from "./names";

/** An animation's frames: quality 80 at effort 2, which keeps a long one inside an upload's time. */
export const MOVING = { quality: 80, effort: 2 } as const;
/** The long edge of the largest size kept (./image's MAX_EDGE). */
const EDGE = 2560;

/**
 * How much animation the site takes (Bernardo, Dec 28, 2026: a 202 frame screen recording, 1590 by 990, was refused
 * under the old cap of 200 megapixels on its frames). What bounds it is the server, a function with 2 GB and 300 s:
 * - a GIF is read a frame at a time and written as it is read, at every size, holding two or three frames' worth
 *   whatever its length (about 100 MB for a screen recording, 1 GB for the largest frames taken).
 *   Time is its bound: 600 megapixels of frames as dropped (318 took 9 s a size);
 * - an animated WebP is read whole, 4 bytes a pixel, so one is taken up to 250 megapixels (1 GB);
 * - a size that goes missing later is made again from the full size, which is a WebP. Past 250 megapixels that one is
 *   read a part at a time and the smaller frames are held until they are written, so the largest smaller size of any
 *   animation stays inside 250 megapixels too;
 * - one frame is at most as large as a still may be (./image's MAX_PIXELS).
 */
export const MAX_ANIMATION_PIXELS = 600_000_000;
export const MAX_WHOLE_PIXELS = 250_000_000;
const MAX_FRAME_PIXELS = 100_000_000;

/** The frame's size once its long edge is brought inside 2560. */
function based(width: number, height: number) {
  const scale = Math.min(1, EDGE / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale), resized: scale < 1 };
}

/** Whether an animation of `frames` frames, each width by height as dropped, can be prepared. A GIF `streams`. */
export function animationFits(width: number, height: number, frames: number, streams: boolean): boolean {
  if (width * height > MAX_FRAME_PIXELS) return false;
  if (width * height * frames > (streams ? MAX_ANIMATION_PIXELS : MAX_WHOLE_PIXELS)) return false;
  const base = based(width, height);
  const largest = Math.max(0, ...WIDTHS.filter((w) => w < base.width));
  return largest * Math.round((base.height * largest) / base.width) * frames <= MAX_WHOLE_PIXELS;
}

/** One animation at a time in this process: two uploads, or two missing copies asked for at once, never hold their frames together. */
const turns = globalThis as { animationLine?: Promise<unknown> };
function inTurn<T>(work: () => Promise<T>): Promise<T> {
  // Kept on the process, not this file: each route may carry its own copy of the file.
  const mine = (turns.animationLine ?? Promise.resolve()).then(work, work);
  turns.animationLine = mine.catch(() => {});
  return mine;
}

/** A part of an animation read at a time, where it can't be read whole: 60 megapixels of frames (240 MB). */
const AT_A_TIME = 60_000_000;

/**
 * An animated GIF or WebP as one animated WebP `width` pixels wide at most, every frame, its timing and its loop kept.
 * Give it the file as dropped when there is one: a GIF is the light one to read (above). `limits` are for the tests:
 * how many pixels of frames a WebP may have to be read in one go, and how many are read at a time past that.
 */
export function animationAt(input: Buffer, width: number, limits = { whole: MAX_WHOLE_PIXELS, part: AT_A_TIME }): Promise<{ data: Buffer; width: number; height: number }> {
  return inTurn(async () => {
    const meta = await sharp(input, { animated: true, limitInputPixels: false }).metadata();
    const frames = meta.pages ?? 1;
    const from = { width: meta.width, height: meta.pageHeight ?? Math.round(meta.height / frames) };
    const smaller = width < from.width;
    if (meta.format === "gif" || from.width * from.height * frames <= limits.whole) {
      const all = sharp(input, { animated: true, limitInputPixels: false });
      const data = await (smaller ? all.resize({ width }) : all).webp(MOVING).toBuffer();
      const made = await sharp(data, { animated: true, limitInputPixels: false }).metadata();
      return { data, width: made.width, height: made.pageHeight ?? from.height };
    }
    // A long WebP: sharp would hold every frame at full size, so it is only ever made smaller.
    if (!smaller) throw new Error(`a ${from.width} wide animation of ${frames} frames is not made again at ${width} wide`);
    // Its frames are read a part at a time and made smaller,
    // and only the small ones are held until the file is written. Each part is found by reading from the start, so
    // this is the slow way, for a size that went missing.
    const height = Math.max(1, Math.round((from.height * width) / from.width));
    const frame = width * height * 4;
    const small = Buffer.allocUnsafe(frame * frames);
    const step = Math.max(1, Math.floor(limits.part / (from.width * from.height)));
    for (let start = 0; start < frames; start += step) {
      const count = Math.min(step, frames - start);
      const some = await sharp(input, { page: start, pages: count, limitInputPixels: false }).resize({ width, height, fit: "fill" }).ensureAlpha().raw().toBuffer();
      if (some.length !== frame * count) throw new Error(`frames ${start} to ${start + count - 1} came back as ${some.length} bytes, not ${frame * count}`);
      some.copy(small, frame * start);
    }
    const data = await sharp(small, { raw: { width, height: height * frames, channels: 4, pageHeight: height }, limitInputPixels: false })
      .webp({ ...MOVING, ...(meta.delay ? { delay: meta.delay } : {}), loop: meta.loop ?? 0 })
      .toBuffer();
    return { data, width, height };
  });
}
