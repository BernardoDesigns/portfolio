"use client";

import { useEffect, useSyncExternalStore } from "react";
import { setSiteLocked, siteLocked, type SiteLockResult } from "./lock";

/**
 * Whether the whole site is locked, for the bar on every edit page: Page wears a lock while it is, so it can't be
 * forgotten (Bernardo, Dec 24, 2026). Asked once per page load, and kept in step with a lock or unlock made here.
 */
let known: boolean | undefined;
let asked = false;
const heard = new Set<() => void>();
const tell = (locked: boolean) => {
  known = locked;
  for (const hear of heard) hear();
};
const listen = (hear: () => void) => {
  heard.add(hear);
  return () => void heard.delete(hear);
};

/** False until the store has said otherwise: the lock is never drawn on a guess. */
export function useSiteLocked(): boolean {
  useEffect(() => {
    if (asked) return;
    asked = true;
    void siteLocked().then((locked) => locked !== null && tell(locked), () => {});
  }, []);
  return useSyncExternalStore(listen, () => known ?? false, () => false);
}

/** Locks or unlocks the site, and tells every bar on the page once it is done. */
export async function lockSite(locked: boolean): Promise<SiteLockResult> {
  const result = await setSiteLocked(locked);
  if (result.ok) tell(locked);
  return result;
}
