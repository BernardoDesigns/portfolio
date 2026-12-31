"use server";

import { requireEditor } from "../auth/gate";
import { hashPassword } from "../auth/password";
import { getLockedStore } from "../stores";

export type LockPasswordResult = { ok: true } | { ok: false; error: string };

/**
 * Sets, or changes, the one password that opens every hidden page (a locked case study, the photography page). Only its scrypt hash is stored, in the
 * private store; the password itself is never logged, kept or sent back. A change signs out every visitor: their
 * cookies carry the old password's version.
 */
export async function setLockPassword(password: unknown): Promise<LockPasswordResult> {
  await requireEditor();
  if (typeof password !== "string" || password.length < 8) return { ok: false, error: "Use at least 8 characters." };
  if (password.length > 200) return { ok: false, error: "Use 200 characters at most." };
  try {
    await getLockedStore().setPassword(await hashPassword(password));
    return { ok: true };
  } catch (error) {
    // The store's own words (no password in them).
    return { ok: false, error: `Couldn't save the password: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Whether the password for hidden pages (locked case studies, hidden photography) is set. Yes or no, and nothing else about it. */
export async function lockPasswordSet(): Promise<boolean> {
  await requireEditor();
  return (await getLockedStore().settings()) !== null;
}

export type SiteLockResult = { ok: true } | { ok: false; error: string };

/**
 * Locks or unlocks the whole site, at once and without a publish: while it is locked every public address shows Under
 * construction to visitors, private study links too, and the editor, signed in, still sees everything (proxy.ts). The
 * mark is looked for again before this answers, so "locked" is only said of a site the store calls locked.
 */
export async function setSiteLocked(locked: unknown): Promise<SiteLockResult> {
  await requireEditor();
  if (typeof locked !== "boolean") return { ok: false, error: "Lock or unlock: nothing else can be asked." };
  try {
    const store = getLockedStore();
    await store.setSiteClosed(locked);
    if ((await store.siteClosed()) !== locked) return { ok: false, error: `The site is still ${locked ? "open" : "locked"}: the change didn't keep. Try again.` };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: `Couldn't ${locked ? "lock" : "unlock"} the site: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Whether the whole site is locked right now. Null when the store can't say. */
export async function siteLocked(): Promise<boolean | null> {
  await requireEditor();
  return getLockedStore().siteClosed().catch(() => null);
}

/**
 * Puts the photography page behind the password for locked studies, or takes it out (Bernardo, Dec 27, 2026: "I want to
 * send someone a link to the photography page and give them the password to see that"). At once, with no publish: the
 * page, the roll's later pages and each photo's address then ask a visitor for the password (proxy.ts). It can't be
 * locked before a password is set: nobody could open it.
 */
export async function setPhotosLocked(locked: unknown): Promise<SiteLockResult> {
  await requireEditor();
  if (typeof locked !== "boolean") return { ok: false, error: "Lock or unlock: nothing else can be asked." };
  try {
    const store = getLockedStore();
    if (locked && (await store.settings()) === null) return { ok: false, error: "Set the password first: Page menu, Set password for hidden pages." };
    await store.setPhotosClosed(locked);
    if ((await store.photosClosed()) !== locked) return { ok: false, error: `Photography is still ${locked ? "showing" : "hidden"}: the change didn't keep. Try again.` };
    return { ok: true };
  } catch (error) {
    return { ok: false, error: `Couldn't ${locked ? "hide" : "show"} photography: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/** Whether the photography page is behind the password right now. Null when the store can't say. */
export async function photosLocked(): Promise<boolean | null> {
  await requireEditor();
  return getLockedStore().photosClosed().catch(() => null);
}
