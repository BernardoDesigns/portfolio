import { io } from "next/cache";
import { cookies } from "next/headers";
import { cache } from "react";
import { SESSION_COOKIE, VISITOR_COOKIE, sessionExpiry, visitorVersion } from "../auth/tokens";
import { getLockedStore, type LockedStore } from "../stores";

/**
 * The password's settings, read once for a request that asks more than once (a study's layout, page and metadata).
 * React's cache lasts one render and no longer, so nothing is kept from one request to the next. Null when the store
 * doesn't answer.
 */
const settingsOnce = cache(() => getLockedStore().settings().catch(() => null));

/**
 * Whether the whole site is locked right now, for a page the proxy let through the lock (the photography page opened
 * with the password): it then draws the locked bar. A store that doesn't answer says no, and the page keeps its full bar.
 */
export const siteClosedNow = (): Promise<boolean> =>
  getLockedStore()
    .siteClosed()
    .catch(() => false);

/**
 * Whether this request may see locked case studies: a live editor session, or a visitor cookie issued for the password
 * as it is now. A changed password has a new version, so every cookie from before it stops counting. A store that
 * doesn't answer opens nothing. locked: a caller's own store (the media route, a test), asked each time.
 */
export async function mayOpenLocked(locked?: LockedStore): Promise<boolean> {
  const jar = await cookies();
  await io(); // the expiry checks read the clock
  if (sessionExpiry(jar.get(SESSION_COOKIE)?.value)) return true;
  const version = visitorVersion(jar.get(VISITOR_COOKIE)?.value);
  if (!version) return false;
  const settings = await (locked ? locked.settings().catch(() => null) : settingsOnce());
  return settings?.version === version;
}
