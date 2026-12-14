import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(path.resolve(__dirname, "../..", "app/globals.css"), "utf8").replace(/\s+/g, " ");

describe("home in edit mode: the story's lines typed in place", () => {
  it("keeps an emptied line's height and shows a faint stand-in", () => {
    expect(css).toContain(".home[data-editing] .home-words [contenteditable] { min-width: 2em; min-height: 1lh; will-change: auto; }");
    expect(css).toContain('.home[data-editing] .home-words [contenteditable]:empty::before { content: "Line"; opacity: 0.4; }');
  });

  it("wears the same dashed edit line as the sentence", () => {
    expect(css).toContain(
      ".home[data-editing] .home-words [contenteditable]:is(:hover, :focus) { outline: var(--rule-divider) dashed var(--fg); outline-offset: 4px; }",
    );
  });
});

describe("home in edit mode: the sentence typed in place", () => {
  it("lifts the sentence over the mast, in edit mode only", () => {
    expect(css).toContain(".home[data-editing] .home-sentence { position: relative; z-index: 1; }");
  });

  it("keeps one line when empty, with a faint stand-in", () => {
    expect(css).toContain(".home[data-editing] .home-sentence > [contenteditable] { min-height: 1lh; }");
    expect(css).toContain('.home[data-editing] .home-sentence > [contenteditable]:empty::before { content: "One line about what you do"; opacity: 0.4; }');
  });

  it("wears the dashed edit line under the pointer or with focus, and nothing more", () => {
    expect(css).toContain(
      ".home[data-editing] .home-sentence > [contenteditable]:is(:hover, :focus) { outline: var(--rule-divider) dashed var(--fg); outline-offset: 4px; }",
    );
  });
});
