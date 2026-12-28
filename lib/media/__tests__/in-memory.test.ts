import fs from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processImage } from "../image";
import { makeCopies } from "../variants";

/**
 * A long animation's smaller copies were written through the temp folder, which on Vercel holds 500 MB: the two
 * longest of five GIFs dropped on a slide show failed with "No space left on device" (Bernardo, Dec 28, 2026). libvips
 * opens its temp file and unlinks it at once, so it never shows in the folder: it shows among this process's open
 * files, which Linux lists (CI runs there; elsewhere the copies are still made and checked).
 */
const spilled = () => {
  if (!fs.existsSync("/proc/self/fd")) return 0;
  let bytes = 0;
  for (const fd of fs.readdirSync("/proc/self/fd")) {
    try {
      if (fs.readlinkSync(`/proc/self/fd/${fd}`).endsWith("(deleted)")) bytes += fs.statSync(`/proc/self/fd/${fd}`).size;
    } catch {}
  }
  return bytes;
};

describe("a long animation is copied without the temp folder", () => {
  it("makes every copy of 72 megapixels of frames (over 200 MB of pixels, past libvips' 100 MB) and writes none of them to a temp file", async () => {
    const [width, height, frames] = [1200, 1000, 60];
    // Flat frames that differ, so it is small to make and still 30 frames to read.
    const raw = Buffer.alloc(width * height * frames * 3);
    for (let i = 0; i < frames; i++) raw.fill(i * 8, i * width * height * 3, (i + 1) * width * height * 3);
    const gif = await sharp(raw, { raw: { width, height: height * frames, channels: 3, pageHeight: height }, limitInputPixels: false }).gif({ loop: 0 }).toBuffer();
    let peak = 0;
    const watch = setInterval(() => void (peak = Math.max(peak, spilled())), 2);
    const image = await processImage(gif, 50_000_000);
    expect(image).toMatchObject({ width, height, name: expect.stringMatching(/-anim\.webp$/) });
    const copies = await makeCopies(image.bytes, image.name, image.width);
    clearInterval(watch);
    expect(copies.map((copy) => copy.name.replace(/^[0-9a-f]{24}/, ""))).toEqual(expect.arrayContaining(["-anim-640.webp", "-anim-1024.webp", "-anim-still.webp"]));
    for (const copy of copies.filter((c) => /-anim-\d+\.webp$/.test(c.name))) expect((await sharp(copy.bytes).metadata()).pages).toBe(frames);
    expect(peak).toBe(0);
  }, 60_000);
});
