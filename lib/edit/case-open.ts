/**
 * Opening a case study from an index row in edit mode, as the public site does it (Bernardo, Dec 27, 2026: "a 1:1
 * replication of everything that happens when its signed out"). There the row's click is one navigation: the list
 * drains to the ground over a pour, then the study's headline slides in and the rest of its header fades in after it.
 * Here a study's editor opens with a full page load, so the two halves are in two documents: the page being left
 * drains what it shows, a note in sessionStorage crosses the load, and the editor it names plays the header in.
 * Only a row does this, as on the public site: a reload, Back, the edit key or an address opened cold play nothing.
 */

import { lastPress, pourIn } from "../../components/BoardPour";

/** Beside the note: where the row was pressed, as a share of the window's width. */
export const CASE_PRESS = "case-press";
/** The note's key. Its value is the path of the editor that should play its header in. */
export const CASE_OPENING = "case-opening";
/** On what drains, while it drains (app/globals.css). */
export const DRAIN = "data-case-drain";
/** On the canvas's root while the header plays in (app/globals.css, beside the public case-open rules). */
export const OPENING = "data-case-open";
/** The pour, --duration-pour, in ms: how long the drain takes. A test holds it to the token. */
export const DRAIN_MS = 320;
/** Longer than the header's whole entrance (the slide, 770ms): the mark comes off after it. */
export const OPENING_MS = 1500;

/** A case study's editor, by its path. */
export const studyEditorPath = (to: string, origin: string): string | null => {
  try {
    const url = new URL(to, origin);
    return url.origin === origin && /^\/edit\/work\/[a-z0-9-]+\/?$/.test(url.pathname) ? url.pathname : null;
  } catch {
    return null;
  }
};

/**
 * A row was pressed and the load to `to` is next. If `to` is a study's editor, it is noted and `drained` (the list on
 * home, the whole study at a study's end rows) drains first; answers when it has. Anywhere else, nothing happens.
 */
export async function openStudyFrom(to: string, drained: HTMLElement | null | undefined): Promise<void> {
  const path = studyEditorPath(to, location.origin);
  if (!path) return;
  try {
    sessionStorage.setItem(CASE_OPENING, path);
    // Where the row was pressed, for the boards that pour behind the study (components/BoardPour.tsx).
    const at = lastPress();
    if (at === null) sessionStorage.removeItem(CASE_PRESS);
    else sessionStorage.setItem(CASE_PRESS, String(at));
  } catch {}
  if (!drained || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  drained.setAttribute(DRAIN, "");
  await new Promise((done) => setTimeout(done, DRAIN_MS));
}

let taken: boolean | undefined;
let press: number | null = null;
/** Whether this document is the editor a row just opened. The note is read once and removed; later calls answer the same. */
export function caseOpening(): boolean {
  if (taken !== undefined || typeof window === "undefined") return taken ?? false;
  try {
    taken = sessionStorage.getItem(CASE_OPENING) === location.pathname;
    sessionStorage.removeItem(CASE_OPENING);
    const at = Number.parseFloat(sessionStorage.getItem(CASE_PRESS) ?? "");
    press = at >= 0 && at <= 1 ? at : null;
    sessionStorage.removeItem(CASE_PRESS);
  } catch {
    taken = false;
  }
  return taken;
}

/**
 * Marks the canvas so its header plays in, and takes the mark off once it has. With it the boards pour behind the
 * study from under the row's press, as on the public site (Bernardo, Dec 30, 2026: "yes i want both in edit mode
 * too"). Nothing, unless a row opened this editor.
 */
export function playCaseOpen(canvas: Document): void {
  if (!caseOpening()) return;
  const root = canvas.documentElement;
  if (root.hasAttribute(OPENING)) return;
  root.setAttribute(OPENING, "");
  pourIn(canvas, press);
  setTimeout(() => root.removeAttribute(OPENING), OPENING_MS);
}
