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
    // Flat frames that differ, so it is small to make and still 60 frames to read.
    const raw = Buffer.alloc(width * height * frames * 3);
    for (let i = 0; i < frames; i++) raw.fill((i * 37) % 256, i * width * height * 3, (i + 1) * width * height * 3);
    const gif = await sharp(raw, { raw: { width, height: height * frames, channels: 3, pageHeight: height }, limitInputPixels: false }).gif({ loop: 3, delay: Array.from({ length: frames }, (_, i) => 40 + (i % 5) * 20) }).toBuffer();
    let peak = 0;
    const watch = setInterval(() => void (peak = Math.max(peak, spilled())), 2);
    const image = await processImage(gif, 50_000_000);
    expect(image).toMatchObject({ width, height, name: expect.stringMatching(/-anim\.webp$/) });
    // Made from the full size, as a size that went missing is: the heavier way, and the one that wrote the temp files.
    const copies = await makeCopies(image.bytes, image.name, image.width);
    // And from the GIF as dropped, as an upload makes them.
    const dropped = await makeCopies(image.bytes, image.name, image.width, gif);
    expect(dropped.map((copy) => copy.name)).toEqual(copies.map((copy) => copy.name));
    const fromGif = await sharp(dropped.find((copy) => copy.name.endsWith("-anim-640.webp"))!.bytes, { animated: true }).metadata();
    expect([fromGif.width, fromGif.pageHeight, fromGif.pages, fromGif.loop]).toEqual([640, 533, frames, 3]);
    clearInterval(watch);
    expect(copies.map((copy) => copy.name.replace(/^[0-9a-f]{24}/, ""))).toEqual(expect.arrayContaining(["-anim-640.webp", "-anim-1024.webp", "-anim-still.webp"]));
    for (const copy of copies.filter((c) => /-anim-\d+\.webp$/.test(c.name))) expect((await sharp(copy.bytes).metadata()).pages).toBe(frames);
    expect(peak).toBe(0);
    // Every frame is there, in order, with its timing and the loop.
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
    // His file, a GIF: 318 megapixels as dropped, its largest smaller size 132.
    expect(animationFits(1590, 990, 202, true)).toBe(true);
    expect(animationFits(1440, 946, 90, true)).toBe(true);
    // Time: over 600 megapixels of frames as dropped.
    expect(animationFits(1590, 990, 382, true)).toBe(false);
    // An animated WebP is read whole: 250 megapixels.
    expect(animationFits(1590, 990, 158, false)).toBe(true);
    expect(animationFits(1590, 990, 202, false)).toBe(false);
    // A size made again later: 170 frames at 1700 by 1000 is 289 megapixels as dropped, but its 1600 wide size is 256.
    expect(animationFits(1700, 1000, 160, true)).toBe(true);
    expect(animationFits(1700, 1000, 170, true)).toBe(false);
    // One frame is at most a still's 100 megapixels.
    expect(animationFits(10_000, 10_000, 2, true)).toBe(true);
    expect(animationFits(10_001, 10_000, 2, true)).toBe(false);
  });

  it("makes a smaller size again from a long full size a part at a time: every frame, in order, with its timing and loop", async () => {
    const { animationAt } = await import("../animation");
    const [width, height, frames] = [400, 300, 23];
    const raw = Buffer.alloc(width * height * frames * 3);
    for (let i = 0; i < frames; i++) raw.fill((i * 37) % 256, i * width * height * 3, (i + 1) * width * height * 3);
    const delay = Array.from({ length: frames }, (_, i) => 40 + (i % 5) * 20);
    const full = await sharp(raw, { raw: { width, height: height * frames, channels: 3, pageHeight: height } }).webp({ loop: 2, delay }).toBuffer();
    // Limits set low, so this small one goes the long one's way, five frames at a time (the last part is three).
    const small = await animationAt(full, 200, { whole: 0, part: width * height * 5 });
    const meta = await sharp(small.data, { animated: true }).metadata();
    expect([small.width, small.height, meta.width, meta.pageHeight, meta.pages, meta.loop]).toEqual([200, 150, 200, 150, frames, 2]);
    expect(meta.delay).toEqual(delay);
    for (const at of [0, 1, 11, 22]) {
      const [grey] = await sharp(small.data, { page: at, pages: 1 }).raw().toBuffer();
      expect(Math.abs(grey - ((at * 37) % 256)), `frame ${at}`).toBeLessThan(6);
    }
    // A long one is never written again at its own size or wider: that would hold every frame at full size.
    await expect(animationAt(full, 400, { whole: 0, part: width * height * 5 })).rejects.toThrow("not made again at 400 wide");
    // Animations take their turns: the second starts only when the first has ended, and one that fails doesn't stop the line.
    const order: string[] = [];
    const mark = (name: string) => () => void order.push(name);
    const bad = animationAt(Buffer.from("not an image"), 200).then(mark("bad ok"), mark("bad failed"));
    const first = animationAt(full, 200, { whole: 0, part: width * height * 5 }).then(mark("first"));
    const second = animationAt(full, 100).then(mark("second"));
    await Promise.all([bad, first, second]);
    expect(order).toEqual(["bad failed", "first", "second"]);
  }, 60_000);
});
