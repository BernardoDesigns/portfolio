import sharp from "sharp";
import { describe, expect, it } from "vitest";
import type { MediaStore } from "../../stores/types";
import { isBaseName, isMediaName, mediaFamily, mediaType, srcSets } from "../names";
import { makeCopies, readMedia } from "../variants";

const hash = "0123456789abcdef01234567";

describe("media names", () => {
  it("takes bases and their copies, and nothing that could walk out of its folder", () => {
    for (const name of [`${hash}.webp`, `${hash}.png`, `${hash}.avif`, `${hash}-640.webp`, `${hash}-1600.avif`]) expect(isMediaName(name)).toBe(true);
    for (const name of [`${hash}-640.png`, `${hash}-800.webp`, `${hash}.jpg`, `../${hash}.webp`, `${hash.toUpperCase()}.webp`]) expect(isMediaName(name)).toBe(false);
    expect([`${hash}.webp`, `${hash}.png`, `${hash}.avif`, `${hash}-640.webp`].map(isBaseName)).toEqual([true, true, false, false]);
    expect(mediaType(`${hash}.avif`)).toBe("image/avif");
  });

  it("lists a base with its AVIF and the widths under its own", () => {
    expect(mediaFamily(`${hash}.webp`, 1200)).toEqual([`${hash}.webp`, `${hash}.avif`, `${hash}-640.avif`, `${hash}-640.webp`, `${hash}-1024.avif`, `${hash}-1024.webp`]);
    expect(mediaFamily(`${hash}.png`, 640)).toEqual([`${hash}.png`, `${hash}.avif`]);
    expect(mediaFamily(`${hash}-640.webp`, 2560)).toEqual([]);
  });

  it("writes srcsets for an upload only, the base as the widest WebP", () => {
    expect(srcSets(`/media/notes/${hash}.webp`, 1200)).toEqual({
      avif: `/media/notes/${hash}-640.avif 640w, /media/notes/${hash}-1024.avif 1024w, /media/notes/${hash}.avif 1200w`,
      webp: `/media/notes/${hash}-640.webp 640w, /media/notes/${hash}-1024.webp 1024w, /media/notes/${hash}.webp 1200w`,
    });
    expect(srcSets("https://example.com/a.webp", 1200)).toBeNull();
    expect(srcSets("/samples/notes-cover.png", 1600)).toBeNull();
    expect(srcSets(`/media/notes/${hash}.webp`, 0)).toBeNull();
  });
});

describe("copies", () => {
  const memory = () => {
    const files = new Map<string, Buffer>();
    const store = {
      put: async (slug: string, name: string, bytes: Buffer) => void files.set(`${slug}/${name}`, bytes),
      get: async (slug: string, name: string) => files.get(`${slug}/${name}`) ?? null,
    } as MediaStore;
    return { files, store };
  };
  const base = () => sharp({ create: { width: 1200, height: 600, channels: 3, background: "#d8d7d1" } }).webp().toBuffer();

  it("makes each copy at its width and format", async () => {
    const copies = await makeCopies(await base(), `${hash}.webp`, 1200);
    const metas = await Promise.all(copies.map(async ({ name, bytes }) => [name, (await sharp(bytes).metadata()).width] as const));
    expect(metas).toEqual([[`${hash}.avif`, 1200], [`${hash}-640.avif`, 640], [`${hash}-640.webp`, 640], [`${hash}-1024.avif`, 1024], [`${hash}-1024.webp`, 1024]]);
    expect((await sharp(copies[0].bytes).metadata()).format).toBe("heif");
  });

  it("makes a copy that isn't stored from its base, keeps it, and finds nothing without a base", async () => {
    const { files, store } = memory();
    expect(await readMedia(store, "notes", `${hash}-640.webp`)).toBeNull();
    await store.put("notes", `${hash}.webp`, await base());
    const copy = await readMedia(store, "notes", `${hash}-640.webp`);
    expect((await sharp(copy!).metadata()).width).toBe(640);
    expect(files.get(`notes/${hash}-640.webp`)).toEqual(copy);
    expect(await readMedia(store, "notes", `${"f".repeat(24)}.webp`)).toBeNull();
  });
});
