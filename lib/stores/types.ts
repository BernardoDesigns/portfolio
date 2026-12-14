import { createHash } from "node:crypto";
import { ContentError, parseCaseStudy, type CaseStudy, type DraftDoc } from "../content/schema";

/** A draft as stored: the doc, and the etag a later save or delete can pass as ifMatch. */
export interface Draft {
  doc: DraftDoc;
  etag: string;
}

/**
 * A save's precondition. ifMatch: the stored draft must still have this etag. ifAbsent: there must be no draft yet,
 * so two tabs starting the same draft can't overwrite each other. Neither: a plain overwrite.
 */
export type SaveOptions = { ifMatch: string; ifAbsent?: never } | { ifAbsent: true; ifMatch?: never } | Record<string, never>;

export interface DraftStore {
  load(slug: string): Promise<Draft | null>;
  /** Validates at the draft bar, then checks the precondition. A failed one throws DraftConflictError. */
  save(slug: string, doc: unknown, options?: SaveOptions): Promise<{ etag: string }>;
  list(): Promise<{ slug: string; etag: string }[]>;
  /** Deleting a draft that isn't there is fine. With ifMatch, throws DraftConflictError when it has moved on. */
  delete(slug: string, options?: { ifMatch?: string }): Promise<void>;
}

/** A published case study and its git blob sha: the baseSha publish compares against (C8). */
export interface Published {
  doc: CaseStudy;
  sha: string;
}

/** What publish hands the store: one case study and the media it references, as one commit. */
export interface Commit {
  slug: string;
  /** The checked doc. Never a draft: a baseSha must not reach the published file. */
  doc: CaseStudy & { baseSha?: never };
  /** The file's sha the draft began from (null: never published), checked in the same attempt as the write. "any" overwrites. */
  expect: string | null | "any";
  /** Media names under /media/<slug>/ the doc references. Ones already published are skipped, not read. */
  media: string[];
  readMedia: (name: string) => Promise<Buffer | null>;
}

export interface PublishedStore {
  read(slug: string): Promise<Published | null>;
  list(): Promise<string[]>;
  /** Writes content/case-studies/<slug>.json and public/media/<slug>/* together. Returns the file's new sha and the commit's. */
  commit(commit: Commit): Promise<{ sha: string; commit: string }>;
  /** How the production build of a commit is going. */
  build(commit: string): Promise<BuildState>;
  /** A published image's bytes, from public/media/<slug>/: what a duplicate copies. */
  readMedia(slug: string, name: string): Promise<Buffer | null>;
  /** Deletes the JSON and public/media/<slug>/ as one commit, if the file is still at expect's sha. */
  remove(slug: string, expect: string): Promise<{ commit: string }>;
  /** The order the index lists case studies in: the slug list kept in content/site.json. Empty when none is kept. */
  order(): Promise<string[]>;
  /** Writes that list as one commit, the rest of site.json untouched. The last write wins: there is one editor. */
  setOrder(slugs: string[]): Promise<{ commit: string }>;
  /** The home page's sentence, kept in content/site.json. Empty when none is kept. */
  sentence(): Promise<string>;
  /** Writes the sentence as one commit, the rest of site.json untouched. The last write wins: there is one editor. */
  setSentence(sentence: string): Promise<{ commit: string }>;
  /** The home page's scrub story lines, kept in content/site.json. Empty when none are kept (the page has its own). */
  lines(): Promise<string[]>;
  /** Writes the lines as one commit, the rest of site.json untouched. The last write wins: there is one editor. */
  setLines(lines: string[]): Promise<{ commit: string }>;
}

/** The order list in site.json's text: slugs only, each once. A missing file, or one with no list, has none. */
export function orderIn(text: string | null): string[] {
  const order = text === null ? undefined : (JSON.parse(text) as { order?: unknown }).order;
  return Array.isArray(order) ? [...new Set(order.filter((slug): slug is string => typeof slug === "string" && isSlug(slug)))] : [];
}

/** site.json's text with the order list set and everything else as it was. No file yet: the smallest valid one. */
export function withOrder(text: string | null, slugs: string[]): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  return `${JSON.stringify({ ...site, order: [...new Set(slugs.map(checkSlug))] }, null, 2)}\n`;
}

/** The longest home sentence kept: two lines at most, so it reads at a glance. */
export const SENTENCE_MAX = 240;

/** The sentence in site.json's text. A missing file, or one with none, has an empty one. */
export function sentenceIn(text: string | null): string {
  const sentence = text === null ? undefined : (JSON.parse(text) as { sentence?: unknown }).sentence;
  return typeof sentence === "string" ? sentence : "";
}

/** One line of plain words: no line breaks, runs of space made one, trimmed, and no longer than SENTENCE_MAX. */
export function cleanSentence(sentence: string): string {
  const clean = sentence.replace(/\s+/g, " ").trim();
  if (clean.length > SENTENCE_MAX) throw new Error(`The sentence is ${clean.length} characters; ${SENTENCE_MAX} at most.`);
  return clean;
}

/** site.json's text with the sentence set and everything else as it was. No file yet: the smallest valid one. */
export function withSentence(text: string | null, sentence: string): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  return `${JSON.stringify({ ...site, sentence: cleanSentence(sentence) }, null, 2)}\n`;
}

/** The scrub story: six lines at most, each short enough to set as a slab. */
export const LINES_MAX = 6;
export const LINE_MAX = 40;

/** The story lines in site.json's text. A missing file, or one with none, has none. */
export function linesIn(text: string | null): string[] {
  const lines = text === null ? undefined : (JSON.parse(text) as { lines?: unknown }).lines;
  return Array.isArray(lines) ? lines.filter((line): line is string => typeof line === "string" && line.trim() !== "") : [];
}

/** Each line made one plain line; emptied lines dropped. At least one must be left, LINES_MAX at most, none over LINE_MAX. */
export function cleanLines(lines: string[]): string[] {
  const clean = lines.map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (clean.length === 0) throw new Error("The story needs at least one line.");
  if (clean.length > LINES_MAX) throw new Error(`The story has ${clean.length} lines; ${LINES_MAX} at most.`);
  const long = clean.find((line) => line.length > LINE_MAX);
  if (long) throw new Error(`"${long}" is ${long.length} characters; ${LINE_MAX} at most.`);
  return clean;
}

/** site.json's text with the story lines set and everything else as it was. No file yet: the smallest valid one. */
export function withLines(text: string | null, lines: string[]): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  return `${JSON.stringify({ ...site, lines: cleanLines(lines) }, null, 2)}\n`;
}

export type BuildState = "building" | "live" | "failed";

/** The published file isn't the one the draft began from. */
export class PublishConflictError extends Error {
  override name = "PublishConflictError";
  constructor(slug: string) {
    super(`${slug}: the published version changed since the draft began`);
  }
}

/** The doc references an image the media store doesn't have. */
export class MissingMediaError extends Error {
  override name = "MissingMediaError";
  constructor(slug: string, name: string) {
    super(`The image /media/${slug}/${name} is missing from storage. Upload it again.`);
  }
}

/** The commit's checks, shared by every adapter: the doc carries no baseSha, every media name is ours. */
export function checkCommit({ slug, doc, media }: Commit): string {
  if ("baseSha" in doc) throw new Error("commit the checked doc, not the draft: it still has a baseSha");
  for (const name of media) mediaKey(slug, name);
  return serialize(parsePublished(slug, doc, `${slug}.json`));
}

/**
 * Uploaded images, private until published (C8 copies them to public/media/<slug>/). Stored at media/<slug>/<name>.
 * The name is a hash of the bytes, so put skips a file that's already there.
 */
export interface MediaStore {
  put(slug: string, name: string, bytes: Buffer): Promise<void>;
  get(slug: string, name: string): Promise<Buffer | null>;
  /** An original the browser sent straight to the store (originals/<slug>/…, see lib/media/limits), or null. */
  original(pathname: string): Promise<Buffer | null>;
  /** Deletes every file under media/<slug>/, and the study's originals. */
  clear(slug: string): Promise<void>;
}

/** A media file's name as lib/media makes it, and nothing else, so no name can walk out of its folder. */
export const isMediaName = (name: string) => /^[0-9a-f]{24}\.(webp|png)$/.test(name);

export function mediaKey(slug: string, name: string): string {
  if (!isMediaName(name)) throw new ContentError(`"${name}" is not a media file name`);
  return `${checkSlug(slug)}/${name}`;
}

export const mediaType = (name: string) => (name.endsWith(".png") ? "image/png" : "image/webp");

/** An empty ifMatch is a caller bug (say, a missing If-Match header read as ""): never let it mean "no check". */
export function checkIfMatch(ifMatch: string | undefined): string | undefined {
  if (ifMatch === "") throw new Error("ifMatch must be an etag, not an empty string");
  return ifMatch;
}

export class DraftConflictError extends Error {
  override name = "DraftConflictError";
  constructor(slug: string) {
    super(`${slug}: the draft changed since it was loaded`);
  }
}

export const isSlug = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

/** Every adapter calls this before it builds a path or key from a slug, so none can be walked out of its folder. */
export function checkSlug(slug: string): string {
  if (!isSlug(slug)) throw new ContentError(`"${slug}" is not a valid slug`);
  return slug;
}

/** Slugs from a folder listing: <slug>.json files only. A stray file (hand-made, or not ours) is skipped, not fatal. */
export const slugsIn = (names: string[]) =>
  names.filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -".json".length)).filter(isSlug).sort();

/** Parses a draft at the draft bar and checks it belongs to this slug. */
export function parseDraft(slug: string, raw: unknown, source: string): DraftDoc {
  checkSlug(slug);
  const doc: DraftDoc = parseCaseStudy(raw, { mode: "draft", source });
  if (doc.slug !== slug) throw new ContentError(`${source} slug: must be "${slug}" (got "${doc.slug}")`);
  return doc;
}

/** Parses a published case study at the publish bar and checks it belongs to this slug. */
export function parsePublished(slug: string, raw: unknown, source: string): CaseStudy {
  checkSlug(slug);
  const doc = parseCaseStudy(raw, { mode: "publish", source });
  if (doc.slug !== slug) throw new ContentError(`${source} slug: must be "${slug}" (got "${doc.slug}")`);
  return doc;
}

/** The sha GitHub reports for a file: sha1 of "blob <bytes>\0" plus the bytes. */
export function gitBlobSha(bytes: Buffer): string {
  return createHash("sha1").update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

/** Drafts are stored as formatted JSON, the same bytes in every adapter. */
export const serialize = (doc: CaseStudy) => `${JSON.stringify(doc, null, 2)}\n`;
