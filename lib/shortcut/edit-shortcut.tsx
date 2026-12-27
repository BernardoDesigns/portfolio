"use client";

import { useEffect } from "react";
import { draftSheet, SHEET_WORDS } from "@/components/sheet/draft-sheet";
import { watchKeyboardLook } from "./keyboard-look";

/**
 * Cmd+Shift+E (Ctrl+Shift+E off a Mac) on a public page opens edit mode for it. The root layout mounts this, so the
 * 404 an unpublished study shows has it too. Every page ships it, so it imports nothing but React and the draft sheet
 * (which imports nothing): lib/checks/check-public-bundles.ts fails the build if it pulls in editor code.
 */

/**
 * The page's own editor: a case study's, the photography page's, or the edit home for any other page. Under /edit, null: the editor owns the key there
 * and leaves edit mode with it.
 */
export function editPathFor(pathname: string): string | null {
  if (/^\/edit(\/|$)/.test(pathname)) return null;
  const slug = /^\/work\/([a-z0-9-]+)\/?$/.exec(pathname)?.[1];
  if (slug) return `/edit/work/${slug}`;
  return /^\/photography(\/\d+)?\/?$/.test(pathname) ? "/edit/photography" : "/edit";
}

/** The edit shortcut: Shift+E with Cmd on a Mac, with Ctrl elsewhere, and no Alt. */
export function isEditKey(event: Pick<KeyboardEvent, "key" | "code" | "shiftKey" | "altKey" | "metaKey" | "ctrlKey">, mac: boolean): boolean {
  // The physical key too, so a layout whose E types another letter (Cyrillic "у") still works.
  const e = event.key.toLowerCase() === "e" || event.code === "KeyE";
  return event.shiftKey && !event.altKey && e && (mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey);
}

export const isMac = () => /Mac|iPhone|iPad|iPod/.test(navigator.platform);
/**
 * The edit key as a menu shows it beside Exit edit mode, or "" where there is no keyboard to press it on: a touch
 * screen (the same test the bar uses to leave out its previews). A hint for a key nobody can press is noise.
 */
export const exitKeys = () => (window.matchMedia("(hover: none), (pointer: coarse)").matches ? "" : isMac() ? "⌘⇧E" : "Ctrl+Shift+E");

/** An edit page has opened in this browser before (lib/edit/sheet-in.tsx sets it), so the key likely lands in the editor. */
const knownEditor = () => {
  try {
    return localStorage.getItem("edit-known") === "1";
  } catch {
    return false;
  }
};

export function EditShortcut() {
  useEffect(() => {
    const mac = isMac();
    let going = false;
    const onKey = (event: KeyboardEvent) => {
      const to = isEditKey(event, mac) ? editPathFor(location.pathname) : null;
      if (!to) return;
      event.preventDefault();
      if (going) return;
      // Assign, so Back returns to this page. Esc and sign-in replace the dialog's entry, so Back never reopens it.
      // Someone who still has to sign in gets no sheet here: it comes down in the editor, after sign-in.
      if (!knownEditor()) return location.assign(to);
      // The draft sheet comes down over this page first, then the editor loads under it.
      going = true;
      void draftSheet().lower(SHEET_WORDS.in).then(() => location.assign(to));
    };
    // Back to this page as the browser kept it, sheet still down: it goes, and the key works again.
    const shown = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      going = false;
      // Back from the sign-in dialog without signing in: the sheet seen on the way there counts for nothing now.
      try {
        sessionStorage.removeItem("draft-sheet-seen");
      } catch {}
      void draftSheet().lift();
    };
    window.addEventListener("pageshow", shown);
    window.addEventListener("keydown", onKey);
    // The root layout mounts this on every page, so every page shows focus only while the keyboard is in use.
    const unwatch = watchKeyboardLook(document);
    // Says the key is live, for e2e: a page can finish loading before it hydrates.
    document.documentElement.dataset.editKey = "on";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pageshow", shown);
      unwatch();
      delete document.documentElement.dataset.editKey;
    };
  }, []);
  return null;
}
