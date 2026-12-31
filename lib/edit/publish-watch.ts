import type { BuildLine } from "./build-poll";

/**
 * A publish follows you (Bernardo, Dec 31, 2026: "I just made am edit to a case study page that is mid publish, then
 * navigated back to the home page and it didnt alert me that a publish action was in progress"). The build of a publish
 * was known only to the page that pressed Publish, and leaving that page is a full load. So the publish is written
 * down here as its commit lands, and every editor page reads it: the dot keeps its publishing ring wherever the editor
 * goes, and the page that is open when the build ends says how it went. This tab only (sessionStorage): another tab
 * didn't press Publish.
 */

const KEY = "publish-watch";
/** Told to this window when the record changes: the storage event only reaches other windows. */
const CHANGED = "publish-watch";
/** A record older than this is not followed: a build takes minutes, and news of an old one is no news. */
export const WATCH_LIFE = 60 * 60 * 1000;

export type Watch = {
  /** The editor page that published: where "Open it" leads. */
  to: string;
  /** What the note calls it: a study's title in quotes, Home, Photography. */
  name: string;
  commit: string;
  at: number;
  /** An edit was made on that page after its Publish: it is a draft, and not in this publish. */
  later?: boolean;
};

/** How a followed build ended, as the note says it. */
export type WatchEnd = Exclude<BuildLine, "building">;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const store = (): Store | null => {
  try {
    return typeof sessionStorage === "undefined" ? null : sessionStorage;
  } catch {
    return null;
  }
};
const tell = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGED));
};

/** The record as stored, for a store that compares by value. null: none. */
export function watchText(from: Store | null = store()): string | null {
  try {
    return from?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

/** The record, if it reads and is fresh. */
export function readWatch(text: string | null, now = Date.now()): Watch | null {
  if (!text) return null;
  try {
    const watch = JSON.parse(text) as Partial<Watch> | null;
    if (!watch || typeof watch.to !== "string" || typeof watch.name !== "string" || typeof watch.commit !== "string" || !watch.commit) return null;
    if (typeof watch.at !== "number" || now - watch.at > WATCH_LIFE || now < watch.at) return null;
    return { to: watch.to, name: watch.name, commit: watch.commit, at: watch.at, ...(watch.later === true ? { later: true } : {}) };
  } catch {
    return null;
  }
}

/** A publish landed and its build began: one publish is followed at a time, the latest. */
export function watchPublish(watch: Omit<Watch, "at" | "later">, now = Date.now(), into: Store | null = store()): void {
  try {
    into?.setItem(KEY, JSON.stringify({ ...watch, at: now } satisfies Watch));
  } catch {}
  tell();
}

/** An edit on the page that published, after its Publish. Nothing to mark on any other page. */
export function markLater(here: string, into: Store | null = store()): void {
  const watch = readWatch(watchText(into));
  if (!watch || watch.to !== here || watch.later) return;
  try {
    into?.setItem(KEY, JSON.stringify({ ...watch, later: true } satisfies Watch));
  } catch {}
  tell();
}

/**
 * The publish is over for this tab: its page said how the build went, the note was read, or the build was stopped.
 * With a commit, only that publish's record goes: a later publish keeps its own.
 */
export function endWatch(commit?: string, into: Store | null = store()): void {
  if (commit && readWatch(watchText(into))?.commit !== commit) return;
  try {
    into?.removeItem(KEY);
  } catch {}
  tell();
}

/** The draft made after that page's Publish is gone (Discard): nothing of it is left to speak of. */
export function clearLater(here: string, into: Store | null = store()): void {
  const watch = readWatch(watchText(into));
  if (!watch || watch.to !== here || !watch.later) return;
  try {
    into?.setItem(KEY, JSON.stringify({ to: watch.to, name: watch.name, commit: watch.commit, at: watch.at } satisfies Watch));
  } catch {}
  tell();
}

/**
 * The page at `to` is no longer what its record says: it was taken off the site or deleted, or it published again with
 * nothing to build. Its record goes; another page's stays.
 */
export function endWatchAt(to: string, into: Store | null = store()): void {
  if (readWatch(watchText(into))?.to === to) endWatch(undefined, into);
}

export function onWatchChange(heard: () => void): () => void {
  window.addEventListener(CHANGED, heard);
  return () => window.removeEventListener(CHANGED, heard);
}

/** The editor's name for an address, so two spellings of one page are one page. */
export const pageOf = (pathname: string) => pathname.replace(/[?#].*$/, "").replace(/(.)\/$/, "$1");

/** A study's name in the note. */
export const studyName = (title: string) => `"${title.trim() || "Untitled"}"`;

/** What the note says. later is said only of a build that went live: the rest is about the publish itself. */
export function watchWords(name: string, end: WatchEnd, later = false): string {
  if (end === "live") return `${name} is live.${later ? " The edit you made after pressing Publish is still a draft." : ""}`;
  if (end === "failed") return `${name} didn't go live: the build failed or was canceled, so the site still shows the previous version. The commit is in GitHub; Vercel says why.`;
  if (end === "slow") return `${name} is still building. Check back later.`;
  return `The build of ${name} can't be checked from here. Vercel shows how it went.`;
}

/** What the dot says while it wears the ring for a publish made on another page. */
export const watchStatus = (name: string) => `Publishing ${name}`;

export const WATCH_BUTTONS = { open: "Open it", done: "Done" } as const;
