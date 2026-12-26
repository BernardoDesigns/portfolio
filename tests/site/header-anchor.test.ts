import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { thickAt, turnAt, turning } from "@/components/case/louvre";
import { anchorOf, HeaderAnchor, PER_COLUMN, PHASES, TURNS, WAYS } from "@/components/case/HeaderAnchor";

const css = fs.readFileSync("app/globals.css", "utf8");
const own = css.slice(css.indexOf("==== Header anchor ===="), css.indexOf("==== Case study blocks ===="));
const html = (slug: string) => renderToStaticMarkup(createElement(HeaderAnchor, { slug }));
const SLUGS = Array.from({ length: 200 }, (_, n) => `study-${n}`);

describe("the header anchor", () => {
  it("is the same every time for one study, and one of 1,152 (16 draws, 72 waves)", () => {
    expect(html("humblebundle")).toBe(html("humblebundle"));
    expect(anchorOf("humblebundle")).toEqual(anchorOf("humblebundle"));
    expect(new Set(SLUGS.map(html)).size).toBeGreaterThan(SLUGS.length * 0.9);
  });

  it("draws every way there is across many studies: 4 directions, fins that drop or rise, all one way or every other one the other way", () => {
    const drawn = new Set(SLUGS.map(anchorOf).map(({ way, rise, weave }) => `${way} ${rise} ${weave}`));
    expect(drawn.size).toBe(WAYS.length * 2 * 2);
  });

  it("gives the studies on the site today each a draw of their own", () => {
    const today = fs.readdirSync("content/case-studies").filter((file) => !file.startsWith("sample-")).map((file) => file.replace(/\.json$/, ""));
    const drawn = today.map(anchorOf).map(({ way, rise, weave }) => `${way} ${rise} ${weave}`);
    expect(new Set(drawn).size).toBe(today.length);
  });

  it("gives each study a wave: one of 12 starts and 6 speeds, every one of them used and named in the stylesheet", () => {
    const all = SLUGS.map(anchorOf);
    expect(new Set(all.map((a) => a.phase))).toEqual(new Set(Array.from({ length: PHASES }, (_, n) => n)));
    expect(new Set(all.map((a) => a.turn))).toEqual(new Set(Array.from({ length: TURNS }, (_, n) => n)));
    for (let k = 1; k < PHASES; k++) expect(own).toContain(`.case-anchor[data-phase="${k}"] { --anchor-phase: ${Math.round(((k * 6.2832) / PHASES) * 1e4) / 1e4}; }`);
    for (let k = 1; k < TURNS; k++) expect(own).toContain(`.case-anchor[data-turn="${k}"] { --anchor-wave: ${Math.round((0.2 + 0.03 * k) * 100) / 100}; }`);
    expect(own).toMatch(/--anchor-phase: 0;\s*--anchor-wave: 0\.2;/);
  });

  it("bunches the thick fins three to five times across the 12 columns, whatever the wave", () => {
    for (let turn = 0; turn < TURNS; turn++) {
      const bunches = (48 * (0.2 + 0.03 * turn)) / Math.PI;
      expect(bunches).toBeGreaterThanOrEqual(3);
      expect(bunches).toBeLessThanOrEqual(5.5);
    }
  });

  it("stands four fins to a column across the 12 columns and out past both edges, and waits by how far the drawing has come", () => {
    const { fins } = anchorOf("humblebundle");
    expect(PER_COLUMN).toBe(4);
    expect(fins.map((fin) => fin.at)).toEqual(Array.from({ length: 113 }, (_, n) => n - 32));
    for (const way of WAYS) {
      const slug = SLUGS.find((s) => anchorOf(s).way === way)!;
      const step = (at: number) => anchorOf(slug).fins.find((fin) => fin.at === at)!.step;
      expect([step(-32), step(0), step(24), step(48), step(80)]).toEqual({ ltr: [0, 0, 24, 48, 48], rtl: [48, 48, 24, 0, 0], out: [24, 24, 0, 24, 24], in: [0, 0, 24, 0, 0] }[way]);
    }
  });

  it("carries only where a fin stands and how long it waits on the fin itself, as whole numbers", () => {
    const out = html("humblebundle");
    expect(out.match(/<span style="--at:-?\d+;--step:\d+"><\/span>/g)).toHaveLength(113);
    expect(out.replace(/ style="--at:-?\d+;--step:\d+"/g, "")).not.toMatch(/\sstyle=/);
  });

  it("is decoration: hidden from a screen reader, with no words and no link, drawn with no script", () => {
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
    expect(own).toMatch(/left: calc\(50% - 50cqw \+ var\(--at\) \* var\(--anchor-col\) \/ 4 \+ 0\.5px - var\(--anchor-thick\) \/ 2\);/);
    expect(own).toMatch(/--anchor-thick: calc\(1\.5px \+ var\(--anchor-fin\) \* 0\.78 \* var\(--anchor-swell\) \* var\(--anchor-swell\)\);/);
    expect(own).toMatch(/@media \(max-width: 699px\) {\s*\.case-header > \.case-anchor {\s*--anchor-fin: calc\(var\(--anchor-col\) \/ 2\);\s*}\s*\.case-anchor > span:nth-of-type\(even\) {\s*display: none;/);
    expect(own).not.toMatch(/opacity/);
    expect(own).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|var\(--ground\)|var\(--color-/i);
    expect(own.match(/background: currentColor;/g)).toHaveLength(2);
  });

  it("turns the fins near the pointer over: thick goes thin, thin goes thick, all the way in the middle half of its reach", () => {
    const room = 26, thickest = 1.5 + 0.78 * room;
    expect(thickAt(thickest, room, 1)).toBeCloseTo(1.5);
    expect(thickAt(1.5, room, 1)).toBeCloseTo(thickest);
    for (const thick of [1.5, 9, thickest]) expect(thickAt(thick, room, 0)).toBe(thick);
    expect([0, 50, -50, 100, 140].map((d) => turnAt(d, 100))).toEqual([1, 1, 1, 0, 0]);
    expect(turnAt(75, 100)).toBeCloseTo(0.5);
  });

  it("turns to the pointer faster than it turns back, the same at any frame rate, and comes to rest", () => {
    expect(turning(0, 1, 60)).toBeGreaterThan(1 - turning(1, 0, 60));
    expect(turning(turning(1, 0, 8), 0, 8)).toBeCloseTo(turning(1, 0, 16));
    let turn = 1;
    for (let ms = 0; ms < 2000; ms += 16) turn = turning(turn, 0, 16);
    expect(turn).toBe(0);
  });

  it("lets a finger scroll the page up and down from the band", () => {
    expect(own).toMatch(/touch-action: pan-y pinch-zoom;/);
  });

  it("moves only on the pour's time and curve, and stands whole under reduced motion", () => {
    for (const line of own.match(/animation: [^;]+;/g)!.filter((l) => !/none/.test(l))) expect(line).toMatch(/var\(--duration-pour\)[^;]*var\(--ease-pour\)/);
    expect(own.replace("--anchor-wait: 0ms;", "")).not.toMatch(/\d+m?s\b/);
    expect(own).not.toMatch(/\btransition\s*:/);
    expect(own).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.case-anchor > i,\s*\.case-anchor > span {\s*animation: none;/);
    expect(own).toMatch(/:root:active-view-transition-type\(case-open\) \.case-anchor {\s*--anchor-wait: calc\(var\(--case-wait\) \+ var\(--case-rest-lag\)\);/);
  });
});
