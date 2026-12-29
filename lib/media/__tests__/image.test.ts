import zlib from "node:zlib";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, MediaError, processImage } from "../image";

/** A photo-like image: seeded noise (xorshift), which no lossless format can squeeze. */
function noise(width: number, height: number) {
  let s = 2463534242;
  const bytes = Buffer.alloc(width * height * 3);
  for (let i = 0; i < bytes.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    bytes[i] = s & 255;
  }
  return sharp(bytes, { raw: { width, height, channels: 3 } });
}
/** A flat one: two colour blocks, like a UI screenshot. */
const flat = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#f4f1ea" } }).composite([
    { input: { create: { width: Math.floor(width / 2), height: 40, channels: 3, background: "#1d1d1f" } }, top: 0, left: 0 },
  ]);

describe("processImage", () => {
  // Bernardo, Dec 29, 2026: a larger file is kept for the enlarged view's zoom (2560 until then).
  it("caps the long edge at 3840px, keeps the ratio, and records the output's size", async () => {
    const kept = await processImage(await noise(3200, 1600).jpeg().toBuffer());
    expect([kept.width, kept.height], "under the cap it is kept whole").toEqual([3200, 1600]);
    const out = await processImage(await noise(4800, 2400).jpeg().toBuffer());
    expect([out.width, out.height]).toEqual([3840, 1920]);
    expect(out.name).toMatch(/^[0-9a-f]{24}\.webp$/);
    expect((await sharp(out.bytes).metadata()).format).toBe("webp");
    // Two large encodes of noise: a slow runner needs more than the default five seconds.
  }, 30_000);

  it("doesn't enlarge a small image", async () => {
    const out = await processImage(await noise(300, 200).png().toBuffer());
    expect([out.width, out.height]).toEqual([300, 200]);
  });

  it("turns every PNG into WebP, a flat screenshot as well as a photo", async () => {
    expect((await processImage(await flat(1600, 1000).png().toBuffer())).name).toMatch(/\.webp$/);
    expect((await processImage(await noise(1200, 1200).png().toBuffer())).name).toMatch(/\.webp$/);
  });

  it("takes WebP and AVIF too", async () => {
    for (const input of [await noise(64, 64).webp().toBuffer(), await noise(64, 64).avif().toBuffer()]) {
      expect((await processImage(input)).width).toBe(64);
    }
  });

  it("names the output by its hash: the same image twice gets the same name", async () => {
    const input = await noise(800, 600).jpeg().toBuffer();
    const [a, b] = [await processImage(input), await processImage(input)];
    expect(a.name).toBe(b.name);
    expect(a.bytes.equals(b.bytes)).toBe(true);
  });

  it("drops metadata such as EXIF", async () => {
    const input = await noise(64, 64).jpeg().withExif({ IFD0: { Copyright: "secret place" } }).toBuffer();
    expect((await sharp(input).metadata()).exif?.toString("latin1")).toContain("secret place");
    expect((await sharp((await processImage(input)).bytes).metadata()).exif).toBeUndefined();
  });

  it("turns a sideways photo upright, and records the upright size", async () => {
    // Stored 300 × 200 with EXIF orientation 6: a camera held on its side. Upright, it's 200 × 300.
    const input = await noise(300, 200).jpeg().withMetadata({ orientation: 6 }).toBuffer();
    const out = await processImage(input);
    expect([out.width, out.height]).toEqual([200, 300]);
    const meta = await sharp(out.bytes).metadata();
    expect([meta.width, meta.height, meta.orientation ?? 1]).toEqual([200, 300, 1]);
  });

  it("refuses an animated PNG, and a still over 100 megapixels, in words", async () => {
    // Two frames that differ (black, then white): identical ones get merged into a still.
    const frames = Buffer.concat([Buffer.alloc(8 * 8 * 4, 0), Buffer.alloc(8 * 8 * 4, 255)]);
    const animated = await sharp(frames, { raw: { width: 8, height: 16, channels: 4, pageHeight: 8 } }).webp({ loop: 0 }).toBuffer();
    expect((await sharp(animated).metadata()).pages).toBe(2);
    // An animated WebP is an animation like a GIF.
    expect((await processImage(animated)).name).toMatch(/^[0-9a-f]{24}-anim\.webp$/);
    // An APNG: a PNG with an acTL chunk (2 frames) right after IHDR. sharp itself reads it as a plain PNG.
    const png = await noise(8, 8).png().toBuffer();
    const body = Buffer.from([...Buffer.from("acTL"), 0, 0, 0, 2, 0, 0, 0, 0]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    const apng = Buffer.concat([png.subarray(0, 33), Buffer.from([0, 0, 0, 8]), body, crc, png.subarray(33)]);
    expect((await sharp(apng).metadata()).format).toBe("png");
    expect(await processImage(apng).catch((e: unknown) => e)).toMatchObject({ status: 415, message: expect.stringMatching(/animated PNG.*Export it as a GIF/) });
    const huge = await sharp({ create: { width: 12_000, height: 9_000, channels: 3, background: "#000" } }).png().toBuffer();
    expect(await processImage(huge).catch((e: unknown) => e)).toMatchObject({
      status: 413,
      message: "That image is 12000 × 9000 pixels. Images can be up to 100 megapixels.",
    });
  });

  it("refuses an export cut short, in words", async () => {
    const whole = await noise(400, 400).png().toBuffer();
    const error = await processImage(whole.subarray(0, whole.length / 2)).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 422, message: expect.stringMatching(/couldn't be read all the way through/) });
  });

  it("keeps an animated GIF moving: every frame, its timing and its loop, as one animated WebP", async () => {
    const frame = (background: string) => sharp({ create: { width: 900, height: 600, channels: 3, background } }).png().toBuffer();
    const gif = await sharp(await Promise.all(["#f00", "#0f0", "#00f"].map(frame)), { join: { animated: true } }).gif({ delay: [80, 120, 400], loop: 0 }).toBuffer();
    const out = await processImage(gif);
    expect(out).toMatchObject({ name: expect.stringMatching(/^[0-9a-f]{24}-anim\.webp$/), width: 900, height: 600 });
    const meta = await sharp(out.bytes).metadata();
    expect(meta).toMatchObject({ format: "webp", pages: 3, delay: [80, 120, 400], loop: 0 });
    // The same file twice is one file.
    expect((await processImage(gif)).name).toBe(out.name);
  });

  it("holds an animation's long edge to 2560px, and takes a GIF of one frame as a still", async () => {
    const frame = (background: string) => sharp({ create: { width: 3000, height: 100, channels: 3, background } }).png().toBuffer();
    const wide = await sharp(await Promise.all(["#000", "#fff"].map(frame)), { join: { animated: true } }).gif().toBuffer();
    expect(await processImage(wide)).toMatchObject({ width: 2560, height: 85 });
    const one = await processImage(await noise(8, 8).gif().toBuffer());
    expect(one).toMatchObject({ name: expect.stringMatching(/^[0-9a-f]{24}\.webp$/), width: 8, height: 8 });
  });

  it("refuses an animation the site can't prepare, saying its size and frames", async () => {
    // What is taken and what isn't is in in-memory.test.ts (animationFits). Here: one refused, with its words. Two flat
    // frames a little over a still's 100 megapixels each, so the file is small and quick to make.
    const frame = (background: string) => sharp({ create: { width: 10_001, height: 10_000, channels: 3, background } }).png().toBuffer();
    const [black, white] = await Promise.all(["#000", "#fff"].map(frame));
    const heavy = await sharp([black, white], { join: { animated: true }, limitInputPixels: false }).gif().toBuffer();
    expect(await processImage(heavy).catch((e: unknown) => e)).toMatchObject({
      status: 413,
      message: "That animation is 10001 × 10000 pixels and 2 frames, more than the site can prepare. Make it shorter or smaller, or use a Video block.",
    });
  }, 120_000);

  it("refuses an SVG and a file that isn't an image, in words", async () => {
    // A whole SVG, with a size and something drawn: an empty one can't be read at all, and was refused for that alone.
    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg' width='40' height='20'><rect width='40' height='20' fill='red'/></svg>");
    expect(await sharp(svg).metadata()).toMatchObject({ format: "svg", width: 40, height: 20 });
    for (const input of [svg, Buffer.from("hello")]) {
      const error = await processImage(input).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(MediaError);
      expect(error).toMatchObject({ status: 415, message: expect.stringContaining("JPEG, PNG, WebP, AVIF or GIF") });
    }
  });

  it("refuses over 8 MB (decimal, as Finder shows it) before decoding, saying how big it is", async () => {
    expect(MAX_UPLOAD_BYTES).toBe(8_000_000);
    const error = await processImage(Buffer.alloc(8_100_000)).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 413, message: "That file is 8.1 MB. Images can be up to 8 MB." });
  });
});
