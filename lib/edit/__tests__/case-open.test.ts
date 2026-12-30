// @vitest-environment happy-dom
import fs from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CASE_OPENING, DRAIN, DRAIN_MS, OPENING, OPENING_MS, studyEditorPath } from "../case-open";

const css = fs.readFileSync("app/globals.css", "utf8");
const at = (path: string) => (window as unknown as { happyDOM: { setURL: (url: string) => void } }).happyDOM.setURL(`https://example.test${path}`);
/** A fresh copy of the module: it reads its note once per document. */
const fresh = async () => {
  vi.resetModules();
  return import("../case-open");
};

beforeEach(() => {
  sessionStorage.clear();
  document.documentElement.removeAttribute(OPENING);
  document.body.innerHTML = "";
  at("/edit");
});

describe("opening a study from a row in edit mode", () => {
  it("knows a study's editor from every other address", () => {
    const origin = "https://example.test";
    expect(studyEditorPath("/edit/work/a-study", origin)).toBe("/edit/work/a-study");
    expect(studyEditorPath(`${origin}/edit/work/a-study?unpublished`, origin)).toBe("/edit/work/a-study");
    for (const to of ["/edit", "/edit/photography", "/work/a-study", "/edit/work/", "https://elsewhere.test/edit/work/a-study", "mailto:a@b.c"]) {
      expect(studyEditorPath(to, origin)).toBeNull();
    }
  });

  it("notes the editor, drains what the row's page shows for one pour, then answers", async () => {
    vi.useFakeTimers();
    const { openStudyFrom } = await fresh();
    const list = document.body.appendChild(document.createElement("ul"));
    let done = false;
    void openStudyFrom("/edit/work/a-study", list).then(() => (done = true));
    expect(sessionStorage.getItem(CASE_OPENING)).toBe("/edit/work/a-study");
    expect(list.hasAttribute(DRAIN)).toBe(true);
    await vi.advanceTimersByTimeAsync(DRAIN_MS - 1);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(done).toBe(true);
    vi.useRealTimers();
  });

  it("carries the place of the row's press across the load, for the boards that pour behind the study", async () => {
    const pressed = window as unknown as Record<symbol, number | undefined>;
    const { openStudyFrom, playCaseOpen, CASE_PRESS } = await fresh();
    pressed[Symbol.for("board-pour.press")] = 0.25;
    void openStudyFrom("/edit/work/a-study", null);
    expect(sessionStorage.getItem(CASE_PRESS)).toBe("0.25");
    // The editor reads it once and takes it away with the note.
    at("/edit/work/a-study");
    playCaseOpen(document);
    expect(sessionStorage.getItem(CASE_PRESS)).toBeNull();
    // A row opened with no press on record leaves none behind from an earlier one.
    sessionStorage.setItem(CASE_PRESS, "0.9");
    pressed[Symbol.for("board-pour.press")] = undefined;
    void openStudyFrom("/edit/work/a-study", null);
    expect(sessionStorage.getItem(CASE_PRESS)).toBeNull();
  });

  it("does nothing on the way anywhere else", async () => {
    const { openStudyFrom } = await fresh();
    const list = document.body.appendChild(document.createElement("ul"));
    await openStudyFrom("/edit/photography", list);
    await openStudyFrom("/", list);
    expect(sessionStorage.getItem(CASE_OPENING)).toBeNull();
    expect(list.hasAttribute(DRAIN)).toBe(false);
  });

  it("the editor the note names plays its header in once, then the mark comes off; the note is gone", async () => {
    vi.useFakeTimers();
    sessionStorage.setItem(CASE_OPENING, "/edit/work/a-study");
    at("/edit/work/a-study");
    const { playCaseOpen, caseOpening } = await fresh();
    playCaseOpen(document);
    expect(document.documentElement.hasAttribute(OPENING)).toBe(true);
    expect(sessionStorage.getItem(CASE_OPENING)).toBeNull();
    // Asked again in the same document (the canvas after the page), it answers the same.
    expect(caseOpening()).toBe(true);
    await vi.advanceTimersByTimeAsync(OPENING_MS);
    expect(document.documentElement.hasAttribute(OPENING)).toBe(false);
    vi.useRealTimers();
  });

  it("an editor no row opened plays nothing: a reload, another study, an address opened cold", async () => {
    at("/edit/work/a-study");
    let { playCaseOpen } = await fresh();
    playCaseOpen(document);
    expect(document.documentElement.hasAttribute(OPENING)).toBe(false);
    sessionStorage.setItem(CASE_OPENING, "/edit/work/another");
    ({ playCaseOpen } = await fresh());
    playCaseOpen(document);
    expect(document.documentElement.hasAttribute(OPENING)).toBe(false);
    expect(sessionStorage.getItem(CASE_OPENING)).toBeNull();
  });

  it("the stylesheet plays the public page's own keyframes on the mark, with no wait, and drains in one pour", () => {
    const squashed = css.replace(/\s+/g, " ");
    const rule = (selector: string) => squashed.slice(squashed.indexOf(`${selector} {`) + (selector.startsWith("} ") ? 2 : 0)).split("}")[0];
    // Word for word the public rules' animations, so the two can't drift apart.
    for (const part of [".case-header > h1", ".case-header > :not(h1)"]) {
      const own = rule(`} [data-case-open] ${part}`).split("{")[1];
      expect(own).toContain("animation:");
      expect(own).toBe(rule(`:root:active-view-transition-type(case-open) ${part}`).split("{")[1]);
    }
    expect(squashed).toContain("[data-case-open] { --case-wait: 0ms; }");
    expect(rule("} [data-case-drain]")).toContain("opacity: 0; transition: opacity var(--duration-pour) var(--ease-pour);");
    expect(squashed).toContain(`--duration-pour: ${DRAIN_MS}ms;`);
    // Still under reduced motion.
    expect(squashed).toContain("@media (prefers-reduced-motion: reduce) { [data-case-open] .case-header > h1, [data-case-open] .case-header > :not(h1) { animation: none; } [data-case-drain] { opacity: 1; transition: none; } }");
    // The header's whole entrance fits inside the time the mark stays on.
    expect(OPENING_MS).toBeGreaterThan(770 + 120 + 430);
  });
});
