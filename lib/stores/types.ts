import type { Placement } from "../content/layout";
import { createHash } from "node:crypto";
import { cardsIn, parseCard, type LockedCard } from "../content/card";
import { ContentError, gridPlacement, parseCaseStudy, plainOf, richText, withVisibility, type CaseStudy, type DraftDoc, type RichText } from "../content/schema";
import { isBaseName, isMediaName } from "../media/names";
import { PHOTO_ALT_MAX, photoFile, PHOTOS_MAX, type RollPhoto } from "../content/photo-roll";

export { isMediaName, mediaType } from "../media/names";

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
  /**
   * Writes content/case-studies/<slug>.json and public/media/<slug>/* together. Returns the file's new sha and the
   * commit's. A locked study is written to the private store instead, and the commit is the one that brought its card
   * in site.json up to date; null when the card needed nothing, so there is no build to wait for.
   */
  commit(commit: Commit): Promise<{ sha: string; commit: string | null }>;
  /** How the production build of a commit is going. */
  build(commit: string): Promise<BuildState>;
  /** A published image's bytes, from public/media/<slug>/: what a duplicate copies. */
  readMedia(slug: string, name: string): Promise<Buffer | null>;
  /** Deletes the JSON and public/media/<slug>/ as one commit, if the file is still at expect's sha. */
  remove(slug: string, expect: string): Promise<{ commit: string | null }>;
  /** The order the index lists case studies in: the slug list kept in content/site.json. Empty when none is kept. */
  order(): Promise<string[]>;
  /** Writes that list as one commit, the rest of site.json untouched. The last write wins: there is one editor. */
  setOrder(slugs: string[]): Promise<{ commit: string }>;
  /** The home page's sentence, kept in content/site.json. Empty when none is kept. */
  sentence(): Promise<string>;
  /** Writes the sentence as one commit, the rest of site.json untouched. The last write wins: there is one editor. */
  setSentence(sentence: string): Promise<{ commit: string }>;
  /** The home page's bio as rich text and the columns it sits on, kept in content/site.json. Each missing when none is kept. */
  bio(): Promise<Bio>;
  /** The home page's scrub story lines, kept in content/site.json. Empty when none are kept (the page has its own). */
  lines(): Promise<string[]>;
  /** Writes the lines as one commit, the rest of site.json untouched. The last write wins: there is one editor. */
  setLines(lines: string[]): Promise<{ commit: string }>;
  /**
   * Publishes the home page's edits as one commit: site.json's sentence, lines and order, and each named study's file
   * with only `hidden` changed. A study that isn't published, or already has the flag, is left alone. shas: the new
   * sha of each study file written. commit null: nothing differed, so nothing was committed. moves: studies a lock
   * takes out of the repo, or an unlock puts back, and the locked studies' cards, in that same commit.
   */
  publishHome(change: HomeChange, moves?: Moves): Promise<{ commit: string | null; shas: Record<string, string> }>;
  /** What content/site.json keeps for the photography page. Nothing when none is kept. */
  photography(): Promise<PhotographyChange>;
}

/**
 * Whole studies a home publish moves out of the repo or back into it, and what site.json says of the locked ones, in
 * its one commit (lib/edit/lock-publish).
 */
export interface Moves {
  /** Leaving: the JSON and all of public/media/<slug>/, only if the JSON is still at expect's sha. */
  remove?: { slug: string; expect: string }[];
  /** Coming back: each written as commit() writes it. One whose file and media are already there adds nothing. */
  add?: Commit[];
  /**
   * site.json's `locked` list, whole: the card of every locked study the index lists, in place of the list that is
   * there. Left out, the list is not touched.
   */
  cards?: LockedCard[];
  /** Slugs taken out of site.json's order, whatever list ends up there: locked studies that are hidden. */
  unlist?: string[];
  /** The commit's message, when the change is not a home publish (a delete, a card brought up to date). */
  message?: string;
}

/** The one password that opens every locked study, as a scrypt hash, and its version: a new one with every change. */
export interface LockSettings {
  hash: string;
  version: string;
}

/**
 * Locked case studies. The repo is public, so a locked study's JSON and images are not in it: they are here, in the
 * private store, and only a visitor with the password (or the editor) is shown them. A study is locked exactly when
 * its doc is here, and then this copy is the published one, whatever the repo still holds.
 */
export interface LockedStore {
  /** Whether the slug is locked. Cheap: the doc is not read. */
  has(slug: string): Promise<boolean>;
  list(): Promise<string[]>;
  /** The locked study, and the git blob sha of its stored bytes: the baseSha its next publish compares against. */
  read(slug: string): Promise<Published | null>;
  /**
   * Writes the media the store lacks, then the doc, if the stored doc is still at expect's sha (null: none yet). Every
   * file written is read back and compared, so a commit that returns is a copy that can be trusted.
   */
  commit(commit: Commit): Promise<{ sha: string }>;
  readMedia(slug: string, name: string): Promise<Buffer | null>;
  /** Deletes the doc first, so the study is no longer locked, then its media and its never-public mark. One that isn't there is fine. */
  remove(slug: string): Promise<void>;
  /**
   * Whether the study is marked as never having been in the public repo: locked straight from a draft, hidden, and
   * neither unlocked nor listed since. Only a mark that is there says yes; anything else is a no.
   */
  neverPublic(slug: string): Promise<boolean>;
  /** Sets or clears that mark. Clearing one that isn't there is fine. */
  setNeverPublic(slug: string, never: boolean): Promise<void>;
  /** Null when no password was ever set, or the file can't be read: then nothing can be locked or opened. */
  settings(): Promise<LockSettings | null>;
  /** Keeps the hash under a new version, which signs every visitor out. */
  setPassword(hash: string): Promise<LockSettings>;
  /**
   * Whether the whole site is closed to visitors (the editor's "Lock whole site"): every public page then shows Under
   * construction, but for the pages behind the password, which still open with it. Cheap: a mark is looked for and nothing is read. Only a mark that is there says yes.
   */
  siteClosed(): Promise<boolean>;
  /** Closes or opens the whole site, at once and without a publish. Opening a site that is open is fine. */
  setSiteClosed(closed: boolean): Promise<void>;
  /**
   * Whether the photography page is behind the password (the photography editor's "Hide this page"): the page, every
   * later page of the roll, and each photo's own address. A mark, as the site's is: only one that is there says yes.
   */
  photosClosed(): Promise<boolean>;
  /** Puts the photography page behind the password or takes it out, at once and without a publish. */
  setPhotosClosed(closed: boolean): Promise<void>;
}

/** The settings file's contents, or null when they aren't a hash and a version. */
export function parseLockSettings(raw: unknown): LockSettings | null {
  const { hash, version } = (raw ?? {}) as Record<string, unknown>;
  return typeof hash === "string" && hash && typeof version === "string" && version ? { hash, version } : null;
}

/** A stored file that doesn't read back as the bytes just written. */
export function checkReadBack(what: string, written: Buffer, stored: Buffer | null): void {
  if (!stored || !stored.equals(written)) throw new Error(`${what} didn't read back from private storage as it was written.`);
}

/** The order list in site.json's text: slugs only, each once. A missing file, or one with no list, has none. */
export function orderIn(text: string | null): string[] {
  const order = text === null ? undefined : (JSON.parse(text) as { order?: unknown }).order;
  return Array.isArray(order) ? [...new Set(order.filter((slug): slug is string => typeof slug === "string" && isSlug(slug)))] : [];
}

/**
 * site.json's text with the locked studies' cards set (when given) and the unlisted slugs out of its order, everything
 * else as it was. The text itself comes back when nothing differs, null when there is no file and nothing to keep. Every
 * card is checked on the way in, so nothing but its six fields can be written.
 */
export function withIndex(text: string | null, cards: readonly LockedCard[] | undefined, unlist: readonly string[] = []): string | null {
  const next = cards?.map((card) => parseCard(card)).sort((a, b) => a.slug.localeCompare(b.slug));
  const out = new Set(unlist.map(checkSlug));
  if (text === null && !next?.length) return null;
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  let changed = false;
  if (next && JSON.stringify(next) !== JSON.stringify(text === null ? [] : cardsNow(text))) {
    changed = true;
    if (next.length) site.locked = next;
    else delete site.locked;
  }
  if (Array.isArray(site.order) && site.order.some((slug) => out.has(slug))) {
    changed = true;
    site.order = site.order.filter((slug) => !out.has(slug));
  }
  return changed ? `${JSON.stringify(site, null, 2)}\n` : text;
}

/** The cards the text holds, or a value that equals no list of cards when they can't be read, so they are written again. */
function cardsNow(text: string): unknown {
  try {
    return cardsIn(text).sort((a, b) => a.slug.localeCompare(b.slug));
  } catch {
    return null;
  }
}

/** site.json's text with the order list set and everything else as it was. No file yet: the smallest valid one. */
export function withOrder(text: string | null, slugs: string[]): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  return `${JSON.stringify({ ...site, order: [...new Set(slugs.map(checkSlug))] }, null, 2)}\n`;
}

/** The longest sentence kept on the photography page. Home's sentence, the bio, has no limit (the owner's call, 2026-12-26). */
export const SENTENCE_MAX = 240;

/** The sentence in site.json's text. A missing file, or one with none, has an empty one. */
export function sentenceIn(text: string | null): string {
  const sentence = text === null ? undefined : (JSON.parse(text) as { sentence?: unknown }).sentence;
  return typeof sentence === "string" ? sentence : "";
}

/** One line of plain words: no line breaks, runs of space made one, trimmed. With `max`, no longer than that. */
export function cleanSentence(sentence: string, max?: number): string {
  const clean = sentence.replace(/\s+/g, " ").trim();
  if (max !== undefined && clean.length > max) throw new Error(`The sentence is ${clean.length} characters; ${max} at most.`);
  return clean;
}

/** site.json's text with the sentence set, its formatted copy gone, and everything else as it was. No file yet: the smallest valid one. */
export function withSentence(text: string | null, sentence: string): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  // A plain sentence takes the place of a formatted bio: the formatted copy would no longer say the same words.
  // (A change that carries formatted text sets it again, after: withBio.)
  delete site.bio;
  return `${JSON.stringify({ ...site, sentence: cleanSentence(sentence) }, null, 2)}\n`;
}

/** The home page's bio beyond its plain words: the formatted text, and the columns its corner points set. */
export interface Bio {
  bio?: RichText;
  bioPlacement?: Placement;
}

/** The bio in site.json's text. A missing file, or parts that don't read as they should, have none. */
export function bioIn(text: string | null): Bio {
  const site = text === null ? {} : (JSON.parse(text) as { bio?: unknown; bioPlacement?: unknown });
  const [doc, placed] = [richText("draft").safeParse(site.bio), gridPlacement.safeParse(site.bioPlacement)];
  return { ...(doc.success ? { bio: doc.data } : {}), ...(placed.success && placed.data ? { bioPlacement: placed.data } : {}) };
}

/** The bio as it is kept: checked as the site's build checks it, so a save can't keep what a publish would break on. */
export function cleanBio(raw: unknown): RichText {
  const doc = richText("publish").safeParse(raw);
  if (!doc.success) throw new ContentError(`home bio: ${doc.error.issues[0]?.message ?? "must be rich text"}`);
  return doc.data;
}

/**
 * site.json's text with the bio set and everything else as it was: the formatted text, its plain words as the
 * sentence, and its columns when given. A bio with no words is kept as none.
 */
export function withBio(text: string | null, { bio, bioPlacement }: Bio): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  if (bio !== undefined) {
    const words = plainOf(bio);
    site.sentence = words;
    if (words) site.bio = bio;
    else delete site.bio;
  }
  if (bioPlacement !== undefined) site.bioPlacement = bioPlacement;
  return `${JSON.stringify(site, null, 2)}\n`;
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

/** The photography page's heading: one word or a few, set as a slab. */
export const HEADING_MAX = 40;

/**
 * The photography page's edits: its heading, its sentence, the columns its photos sit on, and the photos themselves,
 * in order. A field left out is not changed. No `photos` at all means the page has never been given its own: it shows
 * the Flickr feed until it is.
 */
export interface PhotographyChange {
  heading?: string;
  sentence?: string;
  placement?: Placement;
  photos?: RollPhoto[];
}

/** The roll as the stores keep it: each photo one of the roll's own uploads, with a size, and no photo twice. Throws on a bad one. */
export function cleanPhotos(raw: unknown): RollPhoto[] {
  if (!Array.isArray(raw)) throw new ContentError("photography photos: must be a list");
  if (raw.length > PHOTOS_MAX) throw new Error(`The roll holds ${PHOTOS_MAX} photos at most; this is ${raw.length}.`);
  const seen = new Set<string>();
  const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 20000;
  return raw.flatMap((each, at) => {
    const { src, alt, width, height, name } = (each && typeof each === "object" ? each : {}) as Record<string, unknown>;
    const file = typeof src === "string" ? photoFile(src) : null;
    if (!file || !isBaseName(file)) throw new ContentError(`photography photo ${at + 1}: must be one of this page's uploads`);
    if (!whole(width) || !whole(height)) throw new ContentError(`photography photo ${at + 1}: needs its width and height`);
    if (alt !== undefined && typeof alt !== "string") throw new ContentError(`photography photo ${at + 1}: alt must be text`);
    if (name !== undefined && typeof name !== "string") throw new ContentError(`photography photo ${at + 1}: name must be text`);
    if (seen.has(file)) return [];
    seen.add(file);
    const kept = (name ?? "").replace(/\s+/g, " ").trim().slice(0, 200);
    return [{ src: src as string, alt: (alt ?? "").replace(/\s+/g, " ").trim().slice(0, PHOTO_ALT_MAX), width, height, ...(kept ? { name: kept } : {}) }];
  });
}

/** A photography change as the stores keep it: only its four fields, each cleaned. Throws on a bad one. */
export function cleanPhotography(raw: unknown): PhotographyChange {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ContentError("photography: must be an object");
  const { heading, sentence, placement, photos } = raw as Record<string, unknown>;
  const change: PhotographyChange = {};
  if (photos !== undefined) change.photos = cleanPhotos(photos);
  if (heading !== undefined) {
    if (typeof heading !== "string") throw new ContentError("photography heading: must be text");
    change.heading = heading.replace(/\s+/g, " ").trim();
    if (change.heading.length > HEADING_MAX) throw new Error(`The heading is ${change.heading.length} characters; ${HEADING_MAX} at most.`);
  }
  if (sentence !== undefined) {
    if (typeof sentence !== "string") throw new ContentError("photography sentence: must be text");
    change.sentence = cleanSentence(sentence, SENTENCE_MAX);
  }
  if (placement !== undefined) {
    const { start, span } = (placement ?? {}) as Record<string, unknown>;
    const whole = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 12;
    if (!whole(start) || !whole(span) || start + span > 13) throw new ContentError("photography placement: must be columns on the grid's 12");
    change.placement = { start, span };
  }
  return change;
}

/** What site.json's text keeps for the photography page. A missing file, or one with none, keeps nothing. */
export function photographyIn(text: string | null): PhotographyChange {
  const kept = text === null ? undefined : (JSON.parse(text) as { photography?: unknown }).photography;
  try {
    return kept === undefined ? {} : cleanPhotography(kept);
  } catch {
    return {};
  }
}

/** site.json's text with the change laid over what it keeps for the photography page, and everything else as it was. */
export function withPhotography(text: string | null, change: PhotographyChange): string {
  const site: Record<string, unknown> = text === null ? { schemaVersion: 1, reel: [] } : JSON.parse(text);
  return `${JSON.stringify({ ...site, photography: { ...photographyIn(text), ...cleanPhotography(change) } }, null, 2)}\n`;
}

/**
 * The home page's edits: any of its sentence, its story's lines, the index's order, studies to hide or show (slug to
 * hidden), and studies to lock or unlock (slug to locked). A field left out is not changed.
 */
export interface HomeChange {
  sentence?: string;
  /** The bio as rich text. Saved with it, `sentence` is its plain words. */
  bio?: RichText;
  /** The columns the bio sits on. */
  bioPlacement?: Placement;
  lines?: string[];
  order?: string[];
  hidden?: Record<string, boolean>;
  locked?: Record<string, boolean>;
  /** The photography page's edits. They keep their own draft (the same shape, this field alone), and publish the same way. */
  photography?: PhotographyChange;
}

/** The home page's draft: edits saved but not on the site until Publish. */
export interface HomeDraft extends HomeChange {
  updatedAt: string;
}

/** A change as the stores keep it: only its own fields, each cleaned the way its own write cleans it. Throws on a bad one. */
export function parseHomeChange(raw: unknown): HomeChange {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new ContentError("home: must be an object");
  const { sentence, bio, bioPlacement, lines, order, hidden, locked, photography } = raw as Record<string, unknown>;
  const change: HomeChange = {};
  if (sentence !== undefined) {
    if (typeof sentence !== "string") throw new ContentError("home sentence: must be text");
    change.sentence = cleanSentence(sentence);
  }
  if (bio !== undefined) {
    change.bio = cleanBio(bio);
    change.sentence = plainOf(change.bio);
  }
  if (bioPlacement !== undefined) {
    const placed = gridPlacement.safeParse(bioPlacement);
    if (!placed.success || !placed.data) throw new ContentError("home bio columns: must start and end on the grid's 12 columns");
    change.bioPlacement = placed.data;
  }
  if (lines !== undefined) {
    if (!Array.isArray(lines) || !lines.every((line) => typeof line === "string")) throw new ContentError("home lines: must be a list of text");
    change.lines = cleanLines(lines);
  }
  if (order !== undefined) {
    if (!Array.isArray(order) || !order.every((slug) => typeof slug === "string")) throw new ContentError("home order: must be a list of slugs");
    change.order = [...new Set(order.map(checkSlug))];
  }
  for (const [field, flags] of [["hidden", hidden], ["locked", locked]] as const) {
    if (flags === undefined) continue;
    if (!flags || typeof flags !== "object" || Array.isArray(flags)) throw new ContentError(`home ${field}: must be slugs to true or false`);
    const kept: Record<string, boolean> = (change[field] = {});
    for (const [slug, flag] of Object.entries(flags)) {
      if (typeof flag !== "boolean") throw new ContentError(`home ${field} ${slug}: must be true or false`);
      kept[checkSlug(slug)] = flag;
    }
  }
  if (photography !== undefined) change.photography = cleanPhotography(photography);
  return change;
}

/** Parses a stored home draft. */
export function parseHomeDraft(raw: unknown): HomeDraft {
  const updatedAt = (raw as { updatedAt?: unknown } | null)?.updatedAt;
  if (typeof updatedAt !== "string") throw new ContentError("home draft updatedAt: must be a time");
  return { ...parseHomeChange(raw), updatedAt };
}

/**
 * The label shelf (Bernardo, Dec 26, 2026: "when adding a tag it should not automatically be checked"): labels typed
 * into a picker, kept so every picker offers them though no study carries them yet. Kept with the drafts, so a new
 * label costs no commit and no build. The last save wins: there is one editor.
 */
export interface LabelShelf {
  /** Empty when none is kept. */
  load(): Promise<string[]>;
  save(labels: readonly string[]): Promise<void>;
}

/** The most labels the shelf keeps: far more than a portfolio names, few enough that the picker stays a short list. */
export const SHELF_MAX = 40;

/** The shelf as it is stored: text only, each once. Anything else in the file is dropped. */
export function parseShelf(raw: unknown): string[] {
  const all = Array.isArray(raw) ? raw.filter((label): label is string => typeof label === "string" && label.trim() !== "") : [];
  return all.filter((label, at) => all.findIndex((other) => other.toLowerCase() === label.toLowerCase()) === at).slice(0, SHELF_MAX);
}

/** One draft for the one home page. The last save wins: there is one editor. */
export interface HomeDraftStore {
  load(): Promise<HomeDraft | null>;
  /** Cleans the change, stamps it, and stores it in place of the draft that was there. */
  save(change: unknown): Promise<HomeDraft>;
  /** Deleting a draft that isn't there is fine. */
  delete(): Promise<void>;
}

/** The stored draft for a change, stamped now. */
export const homeDraftOf = (change: unknown): HomeDraft => ({ ...parseHomeChange(change), updatedAt: new Date().toISOString() });

/**
 * site.json's text with the change's sentence, lines and order set, and everything else as it was. A change that names
 * none of the three gives the text back untouched (null when there is no file): nothing to write.
 */
export function withHome(text: string | null, change: HomeChange): string | null {
  let next = text;
  if (change.sentence !== undefined) next = withSentence(next, change.sentence);
  if (change.bio !== undefined || change.bioPlacement !== undefined) next = withBio(next, change);
  if (change.lines !== undefined) next = withLines(next, change.lines);
  if (change.order !== undefined) next = withOrder(next, change.order);
  if (change.photography !== undefined) next = withPhotography(next, change.photography);
  return next;
}

/** A published study's text with `hidden` set, or null when it already is: nothing to write. */
export function withHidden(slug: string, text: string, hidden: boolean): string | null {
  const doc = parsePublished(slug, JSON.parse(text), `${slug}.json`);
  if (doc.root.props.hidden === hidden) return null;
  return serialize({ ...doc, updatedAt: new Date().toISOString(), root: { props: withVisibility(doc.root.props, hidden) } });
}

export type BuildState = "building" | "live" | "failed";

/** The published file isn't the one the draft began from. */
export class PublishConflictError extends Error {
  override name = "PublishConflictError";
  constructor(slug: string) {
    super(`${slug}: the published version changed since the draft began`);
  }
}

/**
 * A locked study's change is in the private store, but site.json (its card, the index's order) couldn't be brought up
 * to date. Nothing is lost and nothing private is public: the same publish again finishes it.
 */
export class IndexSyncError extends Error {
  override name = "IndexSyncError";
  /** sha: the private copy's new sha, when this write made it. */
  constructor(readonly slug: string, readonly why: string, readonly sha?: string) {
    super(`${slug}: saved behind the password, but the index couldn't be brought up to date: ${why}`);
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

export function mediaKey(slug: string, name: string): string {
  if (!isMediaName(name)) throw new ContentError(`"${name}" is not a media file name`);
  return `${checkSlug(slug)}/${name}`;
}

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
