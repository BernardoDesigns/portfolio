import "./in-memory";
import sharp from "sharp";
import type { MediaStore } from "../stores/types";
import { animationAt } from "./animation";
import { baseNamesOf, isBaseName, mediaFamily, parseMediaName } from "./names";

/**
 * AVIF at effort 2 keeps an upload to a few seconds (effort 4 took six times as long for files a few percent smaller).
 * 4:4:4 keeps thin coloured text in screenshots and Figma exports sharp, where 4:2:0 smears it.
 */
const AVIF = { quality: 60, effort: 2, chromaSubsampling: "4:4:4" } as const;
const WEBP = { quality: 80 } as const;

/**
 * One copy of a base image, named as lib/media/names names it (<hash>.avif, <hash>-<w>.avif, <hash>-<w>.webp).
 * `dropped` is an animation's file as it was dropped, when it is in hand: its smaller sizes are made from that (./animation).
 */
export async function makeCopy(base: Buffer, name: string, dropped?: Buffer): Promise<Buffer> {
  const parsed = parseMediaName(name);
  if (!parsed || isBaseName(name)) throw new Error(`"${name}" is not a copy's name`);
  if (parsed.animated) {
    // The first frame alone, or every frame at the smaller width.
    if (parsed.still) return sharp(base, { pages: 1 }).webp(WEBP).toBuffer();
    return (await animationAt(dropped ?? base, parsed.width!)).data;
  }
  const image = parsed.width ? sharp(base).resize({ width: parsed.width, withoutEnlargement: true }) : sharp(base);
  return parsed.ext === "avif" ? image.avif(AVIF).toBuffer() : image.webp(WEBP).toBuffer();
}

/** Every copy that goes with a base `width` pixels wide, made from its bytes (an animation's from the file as `dropped`). */
export async function makeCopies(base: Buffer, name: string, width: number, dropped?: Buffer) {
  const names = mediaFamily(name, width).slice(1);
  // An animation's copies are made one after the other, so one that fails stops the rest.
  if (parseMediaName(name)?.animated) {
    const copies: { name: string; bytes: Buffer }[] = [];
    for (const copy of names) copies.push({ name: copy, bytes: await makeCopy(base, copy, dropped) });
    return copies;
  }
  return Promise.all(names.map(async (copy) => ({ name: copy, bytes: await makeCopy(base, copy) })));
}

/**
 * A media file, read with `read`. A copy that isn't there (an image uploaded before copies were made) is made from its
 * base, read the same way. Null when neither is there.
 */
export async function readOrMake(read: (name: string) => Promise<Buffer | null>, name: string): Promise<Buffer | null> {
  const bytes = await read(name);
  if (bytes || isBaseName(name) || !parseMediaName(name)) return bytes;
  for (const baseName of baseNamesOf(name)) {
    const base = await read(baseName);
    if (base) return makeCopy(base, name);
  }
  return null;
}

/** A draft's media file, as readOrMake reads it. A copy it had to make is kept, so the next read is quick. */
export async function readMedia(store: MediaStore, slug: string, name: string): Promise<Buffer | null> {
  const stored = await store.get(slug, name);
  if (stored) return stored;
  const made = await readOrMake(async (file) => (file === name ? null : store.get(slug, file)), name);
  // If the store won't take it, the bytes are still right.
  if (made) await store.put(slug, name, made).catch(() => {});
  return made;
}
