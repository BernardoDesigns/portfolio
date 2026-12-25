import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CaseNeighbours } from "@/components/case/CaseNeighbours";
import { kindredOf, neighboursOf } from "@/components/case/neighbours";
import { RowPreviews } from "@/components/case/RowPreviews";
import { IndexDock } from "@/components/home/IndexDock";
import { previewOfItem } from "@/components/home/index-previews";
import { buttonWidth, holdIn, isLocked, leftOf, PASSWORD_BUTTON, PREVIEW, wayOf } from "@/components/home/preview-window";
import { ScrollDot } from "@/components/home/ScrollDot";
import { IndexList } from "@/components/IndexRow";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {} }) }));

const css = readFileSync("app/globals.css", "utf8");
const direction = readFileSync("docs/direction.md", "utf8");
const rows = [
  { title: "Atlas", href: "/work/atlas" },
  { title: "Big client", href: "/work/big-client", locked: true },
];
const item = { slug: "big-client", title: "Big client", client: "Acme", role: "Lead", year: 2026, summary: "What it was.", tags: [] };

/** A locked study that is listed: the eye decides whether it is listed, the lock whether it opens (Bernardo, Dec 24, 2026). */
describe("a locked study's row on the public index", () => {
  const html = renderToStaticMarkup(createElement(IndexList, { rows }));
  const [open, locked] = html.match(/<a [\s\S]*?<\/a>/g)!;

  it("stands in its place, numbered like the others", () => {
    expect(locked).toContain('<span class="index-num" aria-hidden="true">02</span><span class="index-title">Big client</span>');
    expect(locked).toContain('href="/work/big-client"');
    expect(locked).toContain('class="slab index-row"');
  });

  it("ends in the lock where the others have the arrow, and says so to a screen reader", () => {
    const lock = renderToStaticMarkup(createElement(IndexList, { rows: [rows[1]] })).match(/<span class="index-way">([\s\S]*?)<\/span><\/a>/)![1];
    expect(lock.startsWith('<span class="sr-only">Password needed</span><svg')).toBe(true);
    expect(lock.match(/<svg/g)).toHaveLength(1);
    // The arrow's drawing is not in it, and the lock's is not in an ordinary row.
    const arrow = open.match(/<span class="index-way">([\s\S]*?)<\/span><\/a>/)![1];
    expect(arrow).not.toContain("Password needed");
    expect(arrow).not.toBe(lock.replace('<span class="sr-only">Password needed</span>', ""));
  });

  it("is marked for the dot and the dock, and an ordinary row is as it was", () => {
    expect(locked).toContain('data-locked=""');
    expect(open).not.toContain("data-locked");
    expect(open).toBe(renderToStaticMarkup(createElement(IndexList, { rows: [rows[0]] })).match(/<a [\s\S]*?<\/a>/)![0]);
  });
});

describe("a locked study's row at the end of another study", () => {
  const order = [
    { slug: "a", title: "A" },
    { slug: "b", title: "B" },
    { slug: "c", title: "C", locked: true },
  ];

  it("carries the mark and nothing else of the study", () => {
    expect(neighboursOf(order, "b")).toEqual({ previous: { slug: "a", title: "A", position: 1 }, next: { slug: "c", title: "C", position: 3, locked: true } });
    const full = order.map((row) => ({ ...row, tags: ["Legal"], summary: "never", client: "never" }));
    for (const way of Object.values(neighboursOf(full, "b"))) expect(Object.keys(way).sort()).toEqual(way.locked ? ["locked", "position", "slug", "title"] : ["position", "slug", "title"]);
    expect(JSON.stringify(kindredOf(full, "a"))).not.toContain("never");
    expect(JSON.stringify(kindredOf(full, "b"))).toContain('"slug":"c","title":"C","position":3,"locked":true');
  });

  it("ends in the lock with the same words, after Next", () => {
    const html = renderToStaticMarkup(createElement(CaseNeighbours, neighboursOf(order, "b")));
    expect(html).toMatch(/<a href="\/work\/c" rel="next" class="slab index-row" data-locked="">.*03.*C.*Next<span class="sr-only">Password needed<\/span><svg/);
    expect(html).toMatch(/<a rel="prev" class="slab index-row" href="\/work\/a">(?:(?!Password needed).)*<\/a>/);
  });

  it("keeps its arrow in edit mode, where the lock is a mark in the index's row", () => {
    const html = renderToStaticMarkup(createElement(CaseNeighbours, { ...neighboursOf(order, "b"), editing: true }));
    expect(html).toContain('href="/edit/work/c"');
    expect(html).not.toContain("Password needed");
    expect(html).not.toContain("data-locked");
  });
});

describe("a locked study's preview", () => {
  it("shows the same meta, title and summary, and is marked", () => {
    expect(previewOfItem({ ...item, locked: true })).toEqual({ href: "/work/big-client", title: "Big client", meta: "Acme · Lead", summary: "What it was.", locked: true });
    expect(previewOfItem({ ...item, labels: ["Design leadership"], locked: true }).labels).toBe("Design leadership");
    expect(previewOfItem({ ...item, locked: false })).toEqual({ href: "/work/big-client", title: "Big client", meta: "Acme · Lead", summary: "What it was." });
  });

  it("says Click to enter password in the window's pill, beside Click to open, each over its own rows", () => {
    for (const dot of [ScrollDot, RowPreviews]) {
      const html = renderToStaticMarkup(createElement(dot, { previews: [previewOfItem({ ...item, locked: true })] }));
      expect(html).toContain('<span class="home-dot-open">Click to open</span>');
      expect(html).toContain('<span class="home-dot-open" data-way="password">Click to enter password</span>');
    }
    // Only one of the two shows: the stylesheet picks by the dot's data-way, which the script sets from the row.
    expect(css).toContain('.home-dot[data-over="row"]:not([data-way="password"]) .home-dot-open:not([data-way]),\n.home-dot[data-over="row"][data-way="password"] .home-dot-open[data-way="password"] {');
    const row = (locked: boolean) => ({ hasAttribute: (name: string) => locked && name === "data-locked" }) as Element;
    expect([isLocked(row(false)), wayOf(row(false)), buttonWidth(row(false))]).toEqual([false, "open", PREVIEW.button.width]);
    expect([isLocked(row(true)), wayOf(row(true)), buttonWidth(row(true))]).toEqual([true, "password", PASSWORD_BUTTON.width]);
    expect([isLocked(null), wayOf(null), buttonWidth(null)]).toEqual([false, "open", PREVIEW.button.width]);
  });

  it("gives the longer words a wider pill, drawn the same in the script and the stylesheet", () => {
    const { width, height } = PASSWORD_BUTTON;
    expect(height).toBe(PREVIEW.button.height);
    expect(css).toContain(`.home-dot[data-over="row"][data-way="password"] {\n  width: ${width}px;\n  margin-left: -${width / 2}px;`);
    expect(css).toContain(`.home-preview[data-row][data-way="password"] {\n  --box-left: -${width / 2}px;`);
    expect(css).toMatch(/\.home-dot-open \{\s*white-space: nowrap;/);
    // 23 letters of the 12px mono at 0.6em each, with no less air at the ends than "Click to open" has in its pill.
    const letters = (words: string) => words.length * 12 * 0.6;
    const air = (wide: number, words: string) => (wide - letters(words)) / 2;
    expect(air(width, "Click to enter password")).toBeGreaterThanOrEqual(air(PREVIEW.button.width, "Click to open"));
    expect(direction).toContain(`"Click to enter password" and is ${width} by ${height}px`);
  });

  it("keeps the wider pill in the window and the window on the screen, wherever the pointer is", () => {
    const wide = PASSWORD_BUTTON.width;
    for (const view of [700, 1280, 1920]) {
      for (let pointer = 0; pointer <= view; pointer += 10) {
        const x = holdIn(pointer, view, wide);
        expect(x - wide / 2).toBeGreaterThanOrEqual(0);
        expect(x + wide / 2).toBeLessThanOrEqual(view);
        const left = x + leftOf(x, 440, view, wide);
        expect(left).toBeGreaterThanOrEqual(0);
        expect(left + 440).toBeLessThanOrEqual(view);
        // The pill lies inside the window's sides.
        expect(left).toBeLessThanOrEqual(x - wide / 2);
        expect(left + 440).toBeGreaterThanOrEqual(x + wide / 2);
      }
    }
    // An ordinary row's numbers are what they were.
    expect(holdIn(0, 1280)).toBe(holdIn(0, 1280, PREVIEW.button.width));
    expect(leftOf(600, 440, 1280)).toBe(leftOf(600, 440, 1280, PREVIEW.button.width));
  });

  it("says Tap to enter password in the phone's dock, and Tap to open for the others", () => {
    const source = readFileSync("components/home/IndexDock.tsx", "utf8");
    expect(source).toMatch(/shown\.locked \? \([\s\S]*?<a ref=\{button\} href=\{shown\.href\} className="index-dock-open">\s*Tap to enter password\s*<\/a>/);
    expect(source).toMatch(/<Link ref=\{button\} href=\{shown\.href\} className="index-dock-open" transitionTypes=\{\[CASE_OPEN\]\}>\s*Tap to open\s*<\/Link>/);
    // Closed, the dock holds no study's words at all.
    expect(renderToStaticMarkup(createElement(IndexDock, { previews: [previewOfItem({ ...item, locked: true })] }))).not.toContain("What it was.");
  });

  it("is in the direction, with the rule", () => {
    for (const phrase of ['says "Password needed" to a screen reader', '"Tap to enter password" for a locked study', "the eye decides whether a study is listed, the lock decides whether it opens", "it is a mark, not a button, and the row keeps its arrow"])
      expect(direction).toContain(phrase);
  });
});
