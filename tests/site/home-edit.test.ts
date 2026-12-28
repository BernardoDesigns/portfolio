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
    expect(css).toContain(".home[data-editing] .home-bio .ProseMirror { min-height: 1lh; outline: 0; }");
    expect(css).toContain('.home[data-editing] .home-bio .ProseMirror > p:only-child:has(> br.ProseMirror-trailingBreak:only-child)::before { content: "One line about what you do"; float: left; height: 0; opacity: 0.4; pointer-events: none; }');
  });

  it("wears the dashed edit line under the pointer until it is selected, as a case study's block does", () => {
    expect(css).toContain(
      ".home[data-editing] .home-sentence .editor-block:not(:has(> .editor-frame)):hover > .home-bio { outline: var(--rule-divider) dashed var(--fg); outline-offset: 4px; }",
    );
  });
});

describe("the bio as rich text, on the page and on /edit", () => {
  it("keeps the sentence's measure with no columns, and fills its columns from 768px", () => {
    expect(css).toContain(".home-sentence .home-bio { max-width: 34em; }");
    expect(css).toContain(".home-sentence .home-bio[data-span], .home-sentence .editor-block[data-span] > .home-bio { max-width: none; }");
    expect(css).toContain("@media (min-width: 768px) { .home-sentence > .home-bio[data-span] { width: calc(100% * var(--frame-span) / 12); margin-left: calc(100% * (var(--frame-start) - 1) / 12); } }");
  });

  it("sets its paragraphs at the sentence's size, not a case study's", () => {
    expect(css).toContain(".home-sentence .home-bio :is(p, li) { font-size: inherit; line-height: inherit; }");
  });
});
