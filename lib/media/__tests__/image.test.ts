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
  it("caps the long edge at 2560px, keeps the ratio, and records the output's size", async () => {
    const out = await processImage(await noise(3200, 1600).jpeg().toBuffer());
    expect([out.width, out.height]).toEqual([2560, 1280]);
    expect(out.name).toMatch(/^[0-9a-f]{24}\.webp$/);
    expect((await sharp(out.bytes).metadata()).format).toBe("webp");
  });

  it("doesn't enlarge a small image", async () => {
    const out = await processImage(await noise(300, 200).png().toBuffer());
    expect([out.width, out.height]).toEqual([300, 200]);
  });

  it("keeps a flat PNG (under 1 MB lossless) as PNG, and turns a photo PNG into WebP", async () => {
    expect((await processImage(await flat(1600, 1000).png().toBuffer())).name).toMatch(/\.png$/);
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
    expect((await sharp((await processImage(input)).bytes).metadata()).exif).toBeUndefined();
  });

  it("refuses a GIF, an SVG and a file that isn't an image, in words", async () => {
    const inputs = [await noise(8, 8).gif().toBuffer(), Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'/>"), Buffer.from("hello")];
    for (const input of inputs) {
      const error = await processImage(input).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(MediaError);
      expect(error).toMatchObject({ status: 415, message: expect.stringContaining("JPEG, PNG, WebP or AVIF") });
    }
  });

  it("refuses over 8 MB before decoding, saying how big it is", async () => {
    const error = await processImage(Buffer.alloc(MAX_UPLOAD_BYTES + 1)).catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 413, message: "That file is 8.0 MB. Images can be up to 8 MB." });
  });
});
