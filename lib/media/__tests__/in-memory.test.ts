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
    for (let i = 0; i < frames; i++) raw.fill((i * 37) % 256, i * width * height * 3, (i + 1) * width * height * 3);
    const gif = await sharp(raw, { raw: { width, height: height * frames, channels: 3, pageHeight: height }, limitInputPixels: false }).gif({ loop: 3, delay: Array.from({ length: frames }, (_, i) => 40 + (i % 5) * 20) }).toBuffer();
    let peak = 0;
    const watch = setInterval(() => void (peak = Math.max(peak, spilled())), 2);
    const image = await processImage(gif, 50_000_000);
    expect(image).toMatchObject({ width, height, name: expect.stringMatching(/-anim\.webp$/) });
    const copies = await makeCopies(image.bytes, image.name, image.width);
    clearInterval(watch);
    expect(copies.map((copy) => copy.name.replace(/^[0-9a-f]{24}/, ""))).toEqual(expect.arrayContaining(["-anim-640.webp", "-anim-1024.webp", "-anim-still.webp"]));
    for (const copy of copies.filter((c) => /-anim-\d+\.webp$/.test(c.name))) expect((await sharp(copy.bytes).metadata()).pages).toBe(frames);
    expect(peak).toBe(0);
    // The smaller copies are made a few frames at a time: every frame is there, in order, with its timing and the loop.
    const small = copies.find((copy) => copy.name.endsWith("-anim-640.webp"))!.bytes;
    const meta = await sharp(small, { animated: true }).metadata();
    expect([meta.width, meta.pageHeight, meta.loop]).toEqual([640, 533, 3]);
    expect(meta.delay).toEqual(Array.from({ length: frames }, (_, i) => 40 + (i % 5) * 20));
    for (const at of [0, 1, 29, 30, 59]) {
      const [grey] = await sharp(small, { page: at, pages: 1 }).raw().toBuffer();
      expect(Math.abs(grey - ((at * 37) % 256)), `frame ${at}`).toBeLessThan(6);
    }
  }, 60_000);
});

describe("how much animation the site takes (Bernardo, Dec 28, 2026: 202 frames at 1590 by 990 was refused)", () => {
  it("takes his recording, and refuses by what the server can hold and how long it has", async () => {
    const { animationFits } = await import("../animation");
    // His file: 318 megapixels as dropped, its largest smaller size 132.
    expect(animationFits(1590, 990, 202)).toBe(true);
    expect(animationFits(1440, 946, 90)).toBe(true);
    // Time: over 600 megapixels of frames as dropped.
    expect(animationFits(1590, 990, 382)).toBe(false);
    // Memory: 170 frames at 1700 by 1000 is 289 megapixels as dropped, but its 1600 wide size is 256 held at once.
    expect(animationFits(1700, 1000, 160)).toBe(true);
    expect(animationFits(1700, 1000, 170)).toBe(false);
    // Over 2560 wide the full size is made smaller too, and is the largest one held.
    expect(animationFits(2880, 1800, 60)).toBe(true);
    expect(animationFits(2880, 1800, 70)).toBe(false);
  });
});
