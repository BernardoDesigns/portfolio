import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { GAP, outline, thickAt, turnAt, turning } from "@/components/case/louvre";
import { anchorOf, CLEAR, HeaderAnchor, LINES, PHASES, SHORTEST, TURNS } from "@/components/case/HeaderAnchor";

const css = fs.readFileSync("app/globals.css", "utf8");
const own = css.slice(css.indexOf("==== Header anchor ===="), css.indexOf("==== Case study blocks ===="));
const html = (slug: string) => renderToStaticMarkup(createElement(HeaderAnchor, { slug }));
const SLUGS = Array.from({ length: 200 }, (_, n) => `study-${n}`);

describe("the header anchor", () => {
  it("is the same every time for one study, and its own for every one of 200 studies", () => {
    expect(html("humblebundle")).toBe(html("humblebundle"));
    expect(anchorOf("humblebundle")).toEqual(anchorOf("humblebundle"));
    expect(new Set(SLUGS.map(html)).size).toBe(SLUGS.length);
  });

  it("gives the studies on the site today each lines of their own, and keeps the wave each had", () => {
    const today = fs.readdirSync("content/case-studies").filter((file) => !file.startsWith("sample-")).map((file) => file.replace(/\.json$/, ""));
    expect(new Set(today.map((slug) => JSON.stringify(anchorOf(slug).lines))).size).toBe(today.length);
    // The wave's numbers are the fourth and fifth the seed gives, as before the lines floated (Dec 28, 2026).
    expect(html("casetext-ai-research")).toMatch(/^<div class="case-anchor" data-phase="10" data-turn="3"/);
  });

  it("floats every line: a length of its own from 30 to 95 percent of the window, one in each fifth of that room, lying anywhere clear of both edges", () => {
    expect(SHORTEST).toBe(0.3);
    expect(CLEAR).toBe(0.025);
    const band = (100 - 2 * CLEAR * 100 - SHORTEST * 100) / LINES;
    for (const { lines } of SLUGS.map(anchorOf)) {
      const longs = lines.map((line) => line.to - line.from);
      for (const line of lines) {
        // No line touches the window's edge, so none runs from end to end of it.
        expect(line.from).toBeGreaterThanOrEqual(CLEAR * 100);
        expect(line.to).toBeLessThanOrEqual(100 - CLEAR * 100 + 1e-9);
        expect(Math.round(line.from * 10)).toBeCloseTo(line.from * 10, 6);
        expect(Math.round(line.to * 10)).toBeCloseTo(line.to * 10, 6);
      }
      // One line in every band: so the shortest is under 43 percent and the longest over 82.
      [...longs].sort((a, b) => a - b).forEach((long, k) => {
        expect(long).toBeGreaterThanOrEqual(SHORTEST * 100 + k * band - 0.051);
        expect(long).toBeLessThanOrEqual(SHORTEST * 100 + (k + 1) * band + 0.051);
      });
    }
    // The long line is not always in the same place of the stack, and lines start at many places across.
    expect(new Set(SLUGS.map(anchorOf).map(({ lines }) => lines.findIndex((line) => line.to - line.from >= 81.95))).size).toBe(LINES);
    expect(new Set(SLUGS.flatMap((slug) => anchorOf(slug).lines.map((line) => Math.floor(line.from / 10)))).size).toBeGreaterThanOrEqual(6);
  });

  it("gives each study a wave: one of 12 starts and 6 speeds, every one of them used and named in the stylesheet", () => {
    const all = SLUGS.map(anchorOf);
    expect(new Set(all.map((a) => a.phase))).toEqual(new Set(Array.from({ length: PHASES }, (_, n) => n)));
    expect(new Set(all.map((a) => a.turn))).toEqual(new Set(Array.from({ length: TURNS }, (_, n) => n)));
    for (let k = 1; k < PHASES; k++) expect(own).toContain(`.case-anchor[data-phase="${k}"] { --anchor-phase: ${Math.round(((k * 6.2832) / PHASES) * 1e4) / 1e4}; }`);
    for (let k = 1; k < TURNS; k++) expect(own).toContain(`.case-anchor[data-turn="${k}"] { --anchor-wave: ${Math.round((0.45 + 0.03 * k) * 100) / 100}; }`);
    expect(own).toMatch(/--anchor-phase: 0;\s*--anchor-wave: 0\.45;/);
  });

  it("keeps every line of every wave clear of the next, to the whole pixel", () => {
    const room = (55 - 6 - 2) / LINES;
    for (let phase = 0; phase < PHASES; phase++) for (let turn = 0; turn < TURNS; turn++) {
      let end = 6;
      for (let at = 0; at < LINES; at++) {
        const thick = Math.round(1.5 + (room - 3.5) * Math.sin(phase * 0.5236 + at * (0.45 + 0.03 * turn)) ** 2);
        const top = Math.floor(6 + (at + 0.5) * room - thick / 2);
        expect(top).toBeGreaterThan(end - (at ? 0 : 1));
        end = top + thick;
      }
      expect(end).toBeLessThanOrEqual(6 + LINES * room);
    }
  });

  it("lays five lines, drawn from the slab down or from the ground up", () => {
    expect(LINES).toBe(5);
    const down = anchorOf(SLUGS.find((s) => !anchorOf(s).rise)!).lines, up = anchorOf(SLUGS.find((s) => anchorOf(s).rise)!).lines;
    expect(down.map((line) => [line.at, line.step])).toEqual([0, 1, 2, 3, 4].map((n) => [n, n]));
    expect(up.map((line) => [line.at, line.step])).toEqual([0, 1, 2, 3, 4].map((n) => [n, 4 - n]));
  });

  it("carries only a line's place, its turn to be drawn and where it starts and stops on the line itself, as numbers", () => {
    const out = html("humblebundle");
    const own = / style="--at:\d+;--step:\d+;--from:\d+(?:\.\d)?;--to:\d+(?:\.\d)?"/g;
    expect(new Set(out.match(own))).toHaveProperty("size", LINES);
    expect(out.replace(own, "")).not.toMatch(/\sstyle=/);
  });

  it("is decoration: hidden from a screen reader, with no words and no link, drawn with no script", () => {
    const out = html("humblebundle");
    expect(out).toMatch(/^<div class="case-anchor"(?: data-rise="")? data-phase="\d+" data-turn="\d" aria-hidden="true">/);
    expect(out.replace(/<[^>]+>/g, "")).toBe("");
    expect(out).not.toMatch(/<a |<button|<svg|<img/);
    expect(fs.readFileSync("components/case/HeaderAnchor.tsx", "utf8")).not.toMatch(/"use client"|useEffect|useState/);
  });

  it("draws one slab and one ground line across the whole window, and every piece from both of its ends in", () => {
    for (const slug of SLUGS.slice(0, 20)) {
      expect(html(slug).match(/<i class="case-anchor-slab"><\/i>/g)).toHaveLength(1);
      expect(html(slug).match(/<i class="case-anchor-foot"><\/i>/g)).toHaveLength(1);
      expect(html(slug)).not.toMatch(/data-from|data-way/);
    }
    // Two runs, one from each end, that meet in the middle: nothing shows at first, and the whole piece at the end.
    expect(own).toContain("from {\n    clip-path: polygon(0 0, 0 0, 0 100%, 0 100%, 0 0, 100% 0, 100% 100%, 100% 100%, 100% 0, 100% 0);");
    expect(own).toContain("to {\n    clip-path: polygon(0 0, 50% 0, 50% 100%, 0 100%, 0 0, 100% 0, 100% 100%, 50% 100%, 50% 0, 100% 0);");
    // The drawing lets go of the cut once it is done, so the script's own cut (Louvre) shows after it.
    expect(own).toMatch(/animation: anchor-run calc\(var\(--duration-pour\) \* 2\.5\) var\(--ease-pour\) var\(--anchor-wait\) backwards;/);
    expect(own).not.toMatch(/transform/);
    expect(own).toMatch(/\.case-anchor > span {[^}]*left: round\(var\(--from\) \* 1%, 1px\);\s*right: round\(100% - var\(--to\) \* 1%, 1px\);/);
  });

  it("the stylesheet: as wide as the window, in the type color alone, let through so the grain shows", () => {
    expect(own).toMatch(/\.case-header > \.case-anchor {[^}]*--anchor-room: calc\(\(var\(--anchor-tall\) - var\(--rule-slab\) - var\(--rule-outline\)\) \/ var\(--anchor-lines\)\);[^}]*width: 100vw;[^}]*height: var\(--anchor-tall\);[^}]*margin-inline: calc\(50% - 50vw\);/);
    expect(own).toMatch(/--anchor-thick: round\(1\.5px \+ \(var\(--anchor-room\) - 3\.5px\) \* var\(--anchor-swell\) \* var\(--anchor-swell\), 1px\);/);
    expect(own).not.toMatch(/opacity/);
    expect(own).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|var\(--ground\)|var\(--color-/i);
    expect(own.match(/background: currentColor;/g)).toHaveLength(1);
    expect(own).toMatch(/\scolor: color-mix\(in srgb, var\(--fg\) 74%, transparent\);/);
  });

  it("is 55px tall at every width", () => {
    expect(own.match(/--anchor-tall: [^;]+;/g)).toEqual(["--anchor-tall: 55px;"]);
    expect(own).not.toMatch(/@media \((?:min|max)-width/);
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
    // A line that floats: its outline starts at its own left end and stops at its own right one, wherever it lies.
    const floating = [...outline({ left: 27, width: 37, thick: 2 }, turns, 13, 7)!.matchAll(/([\d.]+)px ([\d.]+)px/g)].map(([, x]) => Number(x));
    expect(floating[0]).toBe(0);
    expect(Math.max(...floating)).toBe(37);
    expect(floating.every((x) => x >= 0 && x <= 37)).toBe(true);
    // A line that lies wholly clear of the turned part is left alone, though others are turned.
    expect(outline({ left: 56, width: 24, thick: 2 }, turns, 13, 7)).toBeNull();
  });

  it("waits for the drawing before it turns a line, and puts every line back when the page is put away", () => {
    // The browser test holds the first (e2e/gate/header-anchor.e2e.ts). The second needs a page kept for the way Back.
    const band = fs.readFileSync("components/case/AnchorBand.tsx", "utf8");
    expect(band).toMatch(/return \(\) => {\s*cancelAnimationFrame\(frame\);[^}]*lines\.forEach\(\(line\) => rest\(line\.el\)\);/);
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
