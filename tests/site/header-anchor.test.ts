import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { anchorOf, HeaderAnchor, WAYS } from "@/components/case/HeaderAnchor";

const css = fs.readFileSync("app/globals.css", "utf8");
const own = css.slice(css.indexOf("==== Header anchor ===="), css.indexOf("==== Case study blocks ===="));
const html = (slug: string) => renderToStaticMarkup(createElement(HeaderAnchor, { slug }));
const SLUGS = Array.from({ length: 200 }, (_, n) => `study-${n}`);

describe("the header anchor", () => {
  it("is the same every time for one study, and its own for each", () => {
    expect(html("humblebundle")).toBe(html("humblebundle"));
    expect(anchorOf("humblebundle")).toEqual(anchorOf("humblebundle"));
    expect(new Set(SLUGS.map(html)).size).toBe(SLUGS.length);
  });

  it("draws every way there is across many studies: 4 directions, columns that drop or rise, columns or panels first", () => {
    const drawn = new Set(SLUGS.map(anchorOf).map(({ way, rise, panelsFirst }) => `${way} ${rise} ${panelsFirst}`));
    expect(drawn.size).toBe(WAYS.length * 2 * 2);
  });

  it("gives the studies on the site today each a draw of their own", () => {
    const today = fs.readdirSync("content/case-studies").filter((file) => !file.startsWith("sample-")).map((file) => file.replace(/\.json$/, ""));
    const drawn = today.map(anchorOf).map(({ way, rise, panelsFirst }) => `${way} ${rise} ${panelsFirst}`);
    expect(new Set(drawn).size).toBe(today.length);
  });

  it("stands a column on every seam of the 12 columns and out past both edges, and waits by how far the drawing has come", () => {
    const { bays } = anchorOf("humblebundle");
    expect(bays.map((bay) => bay.at)).toEqual(Array.from({ length: 29 }, (_, n) => n - 8));
    for (const way of WAYS) {
      const slug = SLUGS.find((s) => anchorOf(s).way === way)!;
      const step = (at: number) => anchorOf(slug).bays.find((bay) => bay.at === at)!.step;
      expect([step(-8), step(0), step(6), step(12), step(20)]).toEqual({ ltr: [0, 0, 6, 12, 12], rtl: [12, 12, 6, 0, 0], out: [6, 6, 0, 6, 6], in: [0, 0, 6, 0, 0] }[way]);
    }
  });

  it("is decoration: hidden from a screen reader, with no words, no link and no script of its own", () => {
    const out = html("humblebundle");
    expect(out).toMatch(/^<div class="case-anchor" data-way="(ltr|rtl|out|in)"[^>]* aria-hidden="true">/);
    expect(out.replace(/<[^>]+>/g, "")).toBe("");
    expect(out).not.toMatch(/<a |<button|<svg|<img/);
    expect(fs.readFileSync("components/case/HeaderAnchor.tsx", "utf8")).not.toMatch(/"use client"|useEffect|useState/);
  });

  it("from both edges in, the slab and the ground line are two halves", () => {
    const slug = SLUGS.find((s) => anchorOf(s).way === "in")!;
    expect(html(slug).match(/case-anchor-slab/g)).toHaveLength(2);
    expect(html(slug).match(/case-anchor-foot/g)).toHaveLength(2);
    const other = SLUGS.find((s) => anchorOf(s).way === "ltr")!;
    expect(html(other).match(/case-anchor-slab/g)).toHaveLength(1);
  });

  it("the stylesheet: as wide as the window, on the page's seams, in the type color alone", () => {
    expect(own).toMatch(/\.case-header > \.case-anchor {[^}]*width: 100vw;[^}]*height: clamp\(72px, 7\.8vw, 100px\);[^}]*margin-inline: calc\(50% - 50vw\);/);
    expect(own).toMatch(/--anchor-col: calc\(100cqw \/ var\(--seam-columns\)\);/);
    expect(own).toMatch(/left: calc\(50% - 50cqw \+ var\(--at\) \* var\(--anchor-col\)\);/);
    expect(own).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|var\(--ground\)|var\(--color-/i);
    expect(own.match(/background: currentColor;/g)).toHaveLength(2);
  });

  it("moves only on the pour's time and curve, and stands whole under reduced motion", () => {
    for (const line of own.match(/animation: [^;]+;/g)!.filter((l) => !/none/.test(l))) expect(line).toMatch(/var\(--duration-pour\)[^;]*var\(--ease-pour\)/);
    expect(own.replace("--anchor-wait: 0ms;", "")).not.toMatch(/\d+m?s\b/);
    expect(own).not.toMatch(/\btransition\s*:/);
    expect(own).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.case-anchor > i,\s*\.case-anchor > span::before,\s*\.case-anchor b {\s*animation: none;/);
    expect(own).toMatch(/:root:active-view-transition-type\(case-open\) \.case-anchor {\s*--anchor-wait: calc\(var\(--case-wait\) \+ var\(--case-rest-lag\)\);/);
  });
});
