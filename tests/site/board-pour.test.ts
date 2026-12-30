import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BOARDS, pourOrder } from "../../components/board-pour";

const read = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");
const css = read("app/globals.css");
const squashed = css.replace(/\s+/g, " ");
const rule = (selector: string) => squashed.match(new RegExp(`${selector.replace(/[.()*:>[\]]/g, "\\$&")} \\{[^}]*\\}`))?.[0] ?? "";

describe("each board's turn", () => {
  const middles = Array.from({ length: BOARDS }, (_, k) => k * 100 + 50);

  it("is one of 0 to 13, each once, wherever the press lands", () => {
    expect(BOARDS).toBe(14);
    for (const press of [-40, 0, 50, 449, 450, 700, 1399, 5000]) {
      expect([...pourOrder(middles, press)].sort((a, b) => a - b)).toEqual(Array.from({ length: BOARDS }, (_, k) => k));
    }
  });

  it("starts under the press and spreads out from it, one board at a time", () => {
    expect(pourOrder(middles, 460)).toEqual([8, 6, 4, 2, 0, 1, 3, 5, 7, 9, 10, 11, 12, 13]);
    expect(pourOrder(middles, 0)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
    expect(pourOrder(middles, 1400)).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0]);
  });

  it("sends the left one first when two boards are as far from the press", () => {
    expect(pourOrder([0, 100, 200], 100)).toEqual([1, 0, 2]);
  });
});

describe("where the pour lives", () => {
  it("is a layer of 14 boards after the page in the site's frame, and starts with a case study's layout", () => {
    expect(read("components/SiteFrame.tsx")).toMatch(/<div className="site">\{children\}<\/div>\s*<BoardPour \/>/);
    const pour = read("components/BoardPour.tsx");
    expect(pour).toMatch(/<div ref=\{layer\} className="pour" aria-hidden="true">/);
    expect(pour).toContain("Array.from({ length: BOARDS }");
    expect(read("app/(site)/work/[slug]/layout.tsx")).toMatch(/<CaseNeighbours \{\.\.\.ends\} \/>\s*<PourStart slug=\{own\} \/>\s*<\/main>/);
  });

  it("pours only while a case-open navigation is drawing, and never for a visitor who asked for less motion", () => {
    const pour = read("components/BoardPour.tsx");
    expect(pour).toContain("`:root:active-view-transition-type(${CASE_OPEN})`");
    expect(pour).toContain("if (caseOpening()) pourIn(document, lastPress());");
    expect(pour).toMatch(/pourIn\([^)]*\) \{\s*if \(matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\) return;/);
  });

  it("is in the editor's canvas too, where a study opened from a row pours with its header", () => {
    expect(read("lib/puck/frames.tsx")).toMatch(/<Grain \/>\s*\{\/\*[^*]*\*\/\}\s*<BoardPour \/>/);
    const open = read("lib/edit/case-open.ts");
    expect(open).toMatch(/root\.setAttribute\(OPENING, ""\);\s*pourIn\(canvas, press\);/);
    expect(read("app/globals.css").replace(/\s+/g, " ")).toContain(":root[data-pouring]:has(.pour) .seam::before { background-image: none; }");
  });
});

describe("the stylesheet: Bernardo's values of Dec 30, 2026", () => {
  it("sets a board's pour, the step between boards, the fresh pour's strength and its drying", () => {
    for (const value of ["--duration-board: 475ms;", "--pour-step: 50ms;", "--pour-fresh: 10%;", "--duration-dry: 570ms;"]) expect(squashed).toContain(value);
  });

  it("lays the boards on the 12 columns and the two gutters, on the seams' level, hidden at rest", () => {
    const layer = rule(".pour");
    for (const part of ["--pour-content: min(var(--content-max), 100% - 2 * var(--gutter));", "position: fixed;", "inset: 0;", "z-index: -1;", "pointer-events: none;", "visibility: hidden;"]) expect(layer).toContain(part);
    expect(rule(".pour > i")).toContain("left: calc((100% - var(--pour-content)) / 2 + (var(--board) - 1) * var(--pour-content) / var(--seam-columns));");
    expect(rule(".pour > i")).toContain("width: calc(var(--pour-content) / var(--seam-columns));");
    expect(rule(".pour > i:first-child")).toContain("width: calc((100% - var(--pour-content)) / 2);");
    expect(rule(".pour > i:last-child")).toMatch(/right: 0; width: auto;/);
  });

  it("gives each board the seam layer's own drawing, so its lines stand where the lines stand at rest", () => {
    expect(squashed).toMatch(/\.seams, \.seam::before, \.pour::before, \.pour > i::before \{ position: fixed; inset: 0; z-index: -1; pointer-events: none; background-image: repeating-linear-gradient\(/);
  });

  it("while the page is marked: the seams leave over one pour, and each board pours on its turn and then dries", () => {
    const moving = squashed.match(/@media \(prefers-reduced-motion: no-preference\) \{ \/\* [^*]* \*\/ :root\[data-pouring\] \.seams:has\(~ \.pour\) \{.*?\} \} @keyframes seams-leave/)?.[0] ?? "";
    expect(moving).toContain(":root[data-pouring] .seams:has(~ .pour) { background-image: none; }");
    expect(moving).toContain(":root[data-pouring] .pour { visibility: visible; }");
    expect(moving).toContain(':root[data-pouring] .pour::before { content: ""; animation: seams-leave var(--duration-pour) var(--ease-pour) both; }');
    expect(moving).toContain(
      "animation: board-pour var(--duration-board) var(--ease-pour) calc(var(--turn, 0) * var(--pour-step)) both, board-dry var(--duration-dry) var(--ease-pour) calc(var(--turn, 0) * var(--pour-step) + var(--duration-board)) both;",
    );
    // Nothing outside that block answers the mark, so reduced motion gets none of it.
    expect(squashed.replace(moving, "")).not.toContain("data-pouring");
  });

  it("pours top to bottom, and dries from the type color at the fresh strength to nothing", () => {
    expect(squashed).toMatch(/@keyframes board-pour \{ from \{ clip-path: inset\(0 0 100% 0\); \} to \{ clip-path: inset\(0\); \} \}/);
    expect(squashed).toMatch(/@keyframes board-dry \{ from \{ background-color: color-mix\(in srgb, var\(--fg\) var\(--pour-fresh\), transparent\); \} to \{ background-color: transparent; \} \}/);
  });

  it("leaves the header's own entry as it was", () => {
    expect(squashed).toContain("--case-wait: 340ms;");
    expect(rule("::view-transition-new(.case-pour)")).toContain("animation: case-hold calc(var(--case-wait) + var(--duration-case-slide)) var(--ease-case-fade) both;");
  });
});
