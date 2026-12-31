"use client";

import { useEffect } from "react";
import { draftSheet, SHEET_WORDS } from "@/components/sheet/draft-sheet";
import { holdPlace, keepPlaceBetween, takePlace } from "../shortcut/keep-place";

/**
 * Set in localStorage once an edit page has opened in this browser. The edit shortcut reads it on public pages: only
 * then does it lower the sheet before it goes, since the session cookie can't be read from script and a visitor who
 * still has to sign in must not be told "You're on the draft". lib/shortcut/edit-shortcut.tsx spells it out again,
 * because it imports nothing from here.
 */
export const EDIT_KNOWN = "edit-known";

/** An edit page other than sign-in: the same test the sheet's own script makes. */
export const isEditPath = (path: string) => /^\/edit(\/|$)/.test(path) && !/^\/edit\/sign-in/.test(path);

const pathOf = (url: string, origin: string) => {
  try {
    const at = new URL(url, origin);
    return at.origin === origin ? at.pathname : null;
  } catch {
    return null;
  }
};

/**
 * Whether this edit page opening is edit mode opening: the moment the sheet is for. Yes when the document began on a
 * public page or on sign-in and got here without a page load (the sign-in redirect, a hold on home's dot), and when it
 * was loaded from a public page of this site. No on a reload, on Back, from another edit page, or at an address
 * opened cold: none of those is a way in.
 */
export function isEntering(at: { loaded: string; type: string; referrer: string; origin: string }): boolean {
  const loaded = pathOf(at.loaded, at.origin);
  if (loaded !== null && !isEditPath(loaded)) return true;
  if (at.type !== "navigate") return false;
  const from = at.referrer ? pathOf(at.referrer, at.origin) : null;
  return from !== null && !isEditPath(from);
}

/**
 * Set by the sheet's own script (components/sheet/draft-sheet.ts) when the way in stopped at the sign-in dialog with
 * the sheet already seen. Read once: the editor that opens after the password comes up without a second sheet.
 */
export const SHEET_SEEN = "draft-sheet-seen";
const takeSeen = () => {
  try {
    const seen = sessionStorage.getItem(SHEET_SEEN) === "1";
    sessionStorage.removeItem(SHEET_SEEN);
    return seen;
  } catch {
    return false;
  }
};

let entered = false;

/**
 * On every edit page, outside its Suspense, so it is there before the draft has loaded: where the screen used to be
 * blank for a second. If the sheet isn't already down (the shortcut lowers it over the public page first), wasn't seen
 * just before the sign-in dialog, and this is a way in, it comes down here. The editor clears it once it is ready (useSheetClear).
 */
export function SheetIn() {
  useEffect(() => {
    try {
      localStorage.setItem(EDIT_KNOWN, "1");
    } catch {}
    // Back to an editor the browser kept whole, frosted as Exit left it: the sheet goes.
    const shown = (event: PageTransitionEvent) => void (event.persisted && draftSheet().lift());
    window.addEventListener("pageshow", shown);
    const seen = takeSeen();
    if (!entered && !seen && !document.querySelector(".draft-sheet")) {
      const load = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
      if (isEntering({ loaded: load?.name ?? location.href, type: load?.type ?? "navigate", referrer: document.referrer, origin: location.origin })) {
        void draftSheet().lower(SHEET_WORDS.in);
      }
    }
    entered = true;
    return () => window.removeEventListener("pageshow", shown);
  }, []);
  return null;
}

/**
 * The editor is ready: the sheet stays the rest of its 3 seconds, then clears. With no sheet up, nothing happens.
 * `view` is the window the page scrolls in (the canvas's own for a study): if the public page was left part way down
 * to get here, the editor opens at the same place (lib/shortcut/keep-place.ts), under the sheet while it is still down.
 */
export function useSheetClear(ready: boolean, view?: Window | null) {
  useEffect(() => {
    if (ready) void draftSheet().clear();
  }, [ready]);
  useEffect(() => {
    if (!ready || !view) return;
    const y = takePlace(location.pathname);
    if (y !== null) return holdPlace(view, y);
  }, [ready, view]);
}

/**
 * Exit edit mode, on the way to a public page: the sheet frosts over the editor and says where the work stands, and
 * answers after its 3 seconds. The full page load that follows lifts it there. Between edit pages there is no sheet.
 */
export async function frostOut(to: string, drafted: boolean, view?: Window | null): Promise<void> {
  const path = pathOf(to, location.origin);
  if (isEditPath(path ?? "/edit")) return;
  // Out to the public side of this very page: it opens where the editor was.
  if (view && path !== null) keepPlaceBetween(location.pathname, path, view);
  await draftSheet().frost(drafted ? SHEET_WORDS.outDraft : SHEET_WORDS.outClean);
}
