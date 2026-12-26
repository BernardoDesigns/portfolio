import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GAP, outline, thickAt, turnAt, turning } from "@/components/case/louvre";
import { anchorOf, HeaderAnchor, LINES, PHASES, PHONE_LINES, TURNS, WAYS } from "@/components/case/HeaderAnchor";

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

  it("draws every way there is across many studies: 4 directions, lines that follow the slab or climb to it, all one way or every other one the other way", () => {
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
    for (let k = 1; k < TURNS; k++) expect(own).toContain(`.case-anchor[data-turn="${k}"] { --anchor-wave: ${Math.round((0.45 + 0.03 * k) * 100) / 100}; }`);
    expect(own).toMatch(/--anchor-phase: 0;\s*--anchor-wave: 0\.45;/);
  });

  it("keeps every line of every wave clear of the next, to the whole pixel, on a phone and wider", () => {
    for (const [lines, room] of [[LINES, 17.3], [LINES, 9.57], [PHONE_LINES, 9.4]]) {
      for (let phase = 0; phase < PHASES; phase++) for (let turn = 0; turn < TURNS; turn++) {
        let end = 6;
        for (let at = 0; at < lines; at++) {
          const thick = Math.round(1.5 + (room - 3.5) * Math.sin(phase * 0.5236 + at * (0.45 + 0.03 * turn)) ** 2);
          const top = Math.floor(6 + (at + 0.5) * room - thick / 2);
          expect(top).toBeGreaterThan(end - (at ? 0 : 1));
          end = top + thick;
        }
        expect(end).toBeLessThanOrEqual(6 + lines * room);
      }
    }
  });

  it("lays seven lines, five on a phone, drawn from the slab down or from the ground up", () => {
    expect([LINES, PHONE_LINES]).toEqual([7, 5]);
    const down = anchorOf(SLUGS.find((s) => !anchorOf(s).rise)!).lines, up = anchorOf(SLUGS.find((s) => anchorOf(s).rise)!).lines;
    expect(down.map((line) => [line.at, line.step])).toEqual([0, 1, 2, 3, 4, 5, 6].map((n) => [n, n]));
    expect(up.map((line) => [line.at, line.step])).toEqual([0, 1, 2, 3, 4, 5, 6].map((n) => [n, 6 - n]));
    const { way, lines } = anchorOf(SLUGS.find((s) => anchorOf(s).weave)!);
    expect(lines.filter((line) => line.at % 2 === 0).every((line) => line.way === way)).toBe(true);
    expect(lines.filter((line) => line.at % 2).every((line) => line.way !== way)).toBe(true);
  });

  it("carries only a line's place and its turn to be drawn on the line itself, as whole numbers", () => {
    const out = html("humblebundle");
    expect(new Set(out.match(/--at:\d+;--step:\d+/g))).toHaveProperty("size", LINES);
    expect(out.replace(/ style="--at:\d+;--step:\d+"/g, "")).not.toMatch(/\sstyle=/);
  });

  it("is decoration: hidden from a screen reader, with no words and no link, drawn with no script", () => {
    const out = html("humblebundle");
    expect(out).toMatch(/^<div class="case-anchor"(?: data-rise="")? data-phase="\d+" data-turn="\d" aria-hidden="true">/);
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

  it("the stylesheet: as wide as the window, in the type color alone, let through so the grain shows", () => {
    expect(own).toMatch(/\.case-header > \.case-anchor {[^}]*--anchor-room: calc\(\(var\(--anchor-tall\) - var\(--rule-slab\) - var\(--rule-outline\)\) \/ var\(--anchor-lines\)\);[^}]*width: 100vw;[^}]*height: var\(--anchor-tall\);[^}]*margin-inline: calc\(50% - 50vw\);/);
    expect(own).toMatch(/--anchor-thick: round\(1\.5px \+ \(var\(--anchor-room\) - 3\.5px\) \* var\(--anchor-swell\) \* var\(--anchor-swell\), 1px\);/);
    expect(own).toMatch(/@media \(max-width: 699px\) {\s*\.case-header > \.case-anchor {\s*--anchor-lines: 5;[^@]*\.case-anchor > \[data-wide\] {\s*display: none;/);
    expect(own).not.toMatch(/opacity/);
    expect(own).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|var\(--ground\)|var\(--color-/i);
    expect(own.match(/background: currentColor;/g)).toHaveLength(1);
    expect(own).toMatch(/\scolor: color-mix\(in srgb, var\(--fg\) 74%, transparent\);/);
  });

  it("stands as tall as the headline's capitals: the headline's own size, times Anton's capitals", () => {
    const size = css.match(/\.case-header h1 {[^}]*font-size: min\(var\(--type-headline\), calc\((var\(--headline-room\) \/ var\(--headline-fit, 1\))\)\);/)![1];
    expect(own).toContain(`--anchor-tall: round(0.8594 * min(var(--type-headline), ${size}), 1px);`);
    expect(renderToStaticMarkup(createElement(HeaderAnchor, { slug: "humblebundle", fit: 3.2 }))).toMatch(/^<div class="case-anchor"[^>]* style="--headline-fit:3\.2" aria-hidden="true">/);
  });

  it("cuts a line only where it is turned, and leaves it alone once nothing is", () => {
    const line = { left: 0, width: 80, thick: 2 };
    const turns = Array.from({ length: 80 / GAP + 1 }, (_, n) => (n === 5 ? 1 : 0));
    expect(outline(line, turns.map(() => 0), 13, 7)).toBeNull();
    const points = [...outline(line, turns, 13, 7)!.matchAll(/([\d.]+)px ([\d.]+)px/g)].map(([, x, y]) => [Number(x), Number(y)]);
    // Straight at both ends, where the line is 2px in the middle of its box, and thick in the middle.
    expect(points.slice(0, 5).map(([x]) => x)).toEqual([0, 32, 40, 48, 80]);
    expect(points[0][1]).toBe(7);
    expect(points[points.length - 1][1]).toBe(9);
    expect(points[7][1] - points[2][1]).toBeCloseTo(thickAt(2, 13, 1), 1);
    // The right half of a line drawn from both edges starts at its own left edge.
    expect(outline({ left: 40, width: 40, thick: 2 }, turns, 13, 7)).toMatch(/^polygon\(0\.0px /);
  });

  it("turns the lines over near the pointer: thick goes thin, thin goes thick, all the way in the middle half of its reach", () => {
    const room = 13, thickest = room - 2;
    expect(thickAt(thickest, room, 1)).toBeCloseTo(1.5);
    expect(thickAt(1.5, room, 1)).toBeCloseTo(thickest);
    for (const thick of [1.5, 6, thickest]) expect(thickAt(thick, room, 0)).toBe(thick);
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
    expect(own).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.case-anchor > \* {\s*animation: none;/);
    expect(own).toMatch(/:root:active-view-transition-type\(case-open\) \.case-anchor {\s*--anchor-wait: calc\(var\(--case-wait\) \+ var\(--case-rest-lag\)\);/);
  });
});
