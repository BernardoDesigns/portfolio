"use client";

import { Suspense, useEffect, useRef, useState, type RefObject } from "react";
import { usePathname } from "next/navigation";
import { draftSheet, SHEET_WORDS } from "@/components/sheet/draft-sheet";
import { armEditHold, holdArmed, STUDY } from "./edit-hold";
import { holdPlace, keepPlaceBetween, takePlace } from "./keep-place";
import { watchKeyboardLook } from "./keyboard-look";

/**
 * Cmd+Shift+E (Ctrl+Shift+E off a Mac) on a public page opens edit mode for it. The root layout mounts this, so the
 * 404 an unpublished study shows has it too. Every page ships it, so it imports nothing but React, the page's path, the hold (and its door) and the draft sheet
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

/**
 * A finger held still on a case study page, in a browser that knows the editor (lib/shortcut/edit-hold.ts). Its own
 * component, under Suspense: it reads the page's path, which a page built ahead of time only has in the browser, and
 * the path is what arms it again when a link changes the page without a load.
 */
function EditHold({ going, returns }: { going: RefObject<boolean>; returns: number }) {
  const pathname = usePathname();
  useEffect(() => {
    if (!holdArmed(pathname, !!document.querySelector(STUDY), knownEditor(), window.matchMedia("(hover: none), (pointer: coarse)").matches)) return;
    return armEditHold(() => {
      const to = editPathFor(location.pathname);
      if (!to || going.current) return;
      going.current = true;
      keepPlaceBetween(location.pathname, to);
      void draftSheet().lower(SHEET_WORDS.in).then(() => location.assign(to));
    });
  }, [pathname, returns, going]);
  return null;
}

export function EditShortcut() {
  // On the way to the editor already: a second key or a second hold starts nothing.
  const going = useRef(false);
  // Back to this page as the browser kept it: counted, so the hold is armed afresh with an empty ring.
  const [returns, setReturns] = useState(0);

  useEffect(() => {
    const mac = isMac();
    const onKey = (event: KeyboardEvent) => {
      const to = isEditKey(event, mac) ? editPathFor(location.pathname) : null;
      if (!to) return;
      event.preventDefault();
      if (going.current) return;
      // A page's own editor opens as far down as the page is (keep-place.ts).
      keepPlaceBetween(location.pathname, to);
      // Assign, so Back returns to this page. Esc and sign-in replace the dialog's entry, so Back never reopens it.
      // Someone who still has to sign in gets no sheet here: it comes down in the editor, after sign-in.
      if (!knownEditor()) return location.assign(to);
      // The draft sheet comes down over this page first, then the editor loads under it.
      going.current = true;
      void draftSheet().lower(SHEET_WORDS.in).then(() => location.assign(to));
    };
    // Back to this page as the browser kept it, sheet still down: it goes, and the key works again.
    const shown = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      going.current = false;
      setReturns((n) => n + 1);
      // Back from the sign-in dialog without signing in: the sheet seen on the way there counts for nothing now.
      try {
        sessionStorage.removeItem("draft-sheet-seen");
      } catch {}
      void draftSheet().lift();
    };
    window.addEventListener("pageshow", shown);
    window.addEventListener("keydown", onKey);
    // Out of the editor to this page: it opens where the editor was.
    // On a public page only: the root layout mounts this under /edit too, where the editor takes its own place once
    // its canvas is ready.
    const kept = editPathFor(location.pathname) === null ? null : takePlace(location.pathname);
    const letGo = kept === null ? null : holdPlace(window, kept);
    // The root layout mounts this on every page, so every page shows focus only while the keyboard is in use.
    const unwatch = watchKeyboardLook(document);
    // Says the key is live, for e2e: a page can finish loading before it hydrates.
    document.documentElement.dataset.editKey = "on";
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pageshow", shown);
      letGo?.();
      unwatch();
      delete document.documentElement.dataset.editKey;
    };
  }, []);
  return (
    <Suspense fallback={null}>
      <EditHold going={going} returns={returns} />
    </Suspense>
  );
}
