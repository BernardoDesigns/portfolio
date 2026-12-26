import type { BlockProps } from "../content/schema";
import { upload } from "./media-fields";
import { MAKING, sendingWords, setUpload } from "./uploads";

type ImageRef = BlockProps<"Image">["image"];

/** The field a batch reports under, among a block's uploads (lib/puck/uploads.ts). */
const FIELD = "batch";

/** A file's name as the content keeps it: one line. */
const oneLine = (name: string) => name.replace(/[\r\n\v\f\x85\p{Zl}\p{Zp}]/gu, " ");

/** File names in the order a person reads them: "shot-2" before "shot-10". */
export const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });

/** Only images are sent; the rest are named in what comes back. */
const isImage = (file: File) => /^image\/(jpeg|png|webp|avif|gif)$/.test(file.type);

/**
 * Several files for one block, dropped on it or picked at once (Bernardo, Dec 26, 2026): sent one after another, each
 * landing on the block as it arrives, so a slow or failed one never holds back the rest. `room` is how many the block
 * can still take. The block's progress line says which file is on its way and how far. Answers with one line per file
 * that didn't make it, in words.
 */
export async function sendBatch(owner: string, slug: string, files: readonly File[], room: number, land: (image: ImageRef) => void): Promise<string[]> {
  const problems: string[] = [];
  const images = files.filter(isImage);
  for (const file of files) if (!isImage(file)) problems.push(`${file.name} isn't an image this site takes. Use a JPEG, PNG, WebP, AVIF or GIF.`);
  const taken = images.slice(0, Math.max(0, room));
  if (images.length > taken.length) problems.push(`Only ${taken.length} of ${images.length} fit: this block is full after that.`);
  for (const [index, file] of taken.entries()) {
    const which = taken.length > 1 ? `Image ${index + 1} of ${taken.length}: ` : "";
    const say = (sent: number | null) => setUpload(owner, FIELD, { value: sent, words: `${which}${sent === null ? MAKING : sendingWords(sent)}` });
    say(0);
    const result = await upload(slug, file, say);
    if (typeof result === "string") problems.push(`${file.name}: ${result}`);
    else land({ alt: "", ...result, name: oneLine(file.name) });
  }
  setUpload(owner, FIELD);
  return problems;
}
