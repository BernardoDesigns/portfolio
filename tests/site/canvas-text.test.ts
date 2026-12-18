import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// The page and the editor set text alike. On the page a text's paragraphs are .rich-text's own children (the summary's are
// .case-header's); on /edit they are the children of the inline editor's root, .tiptap.ProseMirror, two boxes further in. A
// rule that reads a direct child reaches one side only unless it names both, and then an edit looks lost on the page.
const css = readFileSync(path.resolve(__dirname, "../../app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body: body.replace(/\s+/g, " ").trim() }));
const rule = (selector: string) => rules.filter((r) => r.selector.replace(/\s+/g, " ") === selector).map((r) => r.body).join(" ");

const READS_A_CHILD = /(?:^|[\s,(])(?:\.rich-text|:is\([^)]*\.rich-text[^)]*\)) >/;

describe("text on the page and on the editor canvas", () => {
  it("names the inline editor's root in every rule that reads a text's direct children", () => {
    const direct = rules.filter((r) => READS_A_CHILD.test(r.selector));
    expect(direct.length).toBeGreaterThan(8);
    // A blank line's height is the one thing the canvas has by itself: the inline editor keeps a break in it.
    for (const { selector, body } of direct.filter((r) => r.body !== "min-height: 1lh;")) expect(selector, `${selector} { ${body} }`).toContain(".ProseMirror");
  });

  it("outranks Puck's own rule that takes the margin off the first paragraph of a text", () => {
    const gaps = rules.filter((r) => READS_A_CHILD.test(r.selector) && /^margin-top/.test(r.body) && !/blockquote > p/.test(r.selector));
    expect(gaps.length).toBeGreaterThan(3);
    for (const { selector } of gaps) expect(selector).toContain(".rich-text .tiptap.ProseMirror[contenteditable] >");
    // If this stops matching, Puck changed the rule and the [contenteditable] may no longer be needed.
    const puck = readFileSync(path.resolve(__dirname, "../../node_modules/@puckeditor/core/dist/no-external.css"), "utf8");
    expect(puck).toMatch(/\._RichTextEditor_\w+ \.rich-text \* p:first-of-type {\s*margin-top: 0;/);
  });

  it("lets a text block's columns set its line from 768px, with no cap on the text or a quote in it", () => {
    expect(rule(".rich-text[data-start][data-span] :is(p, ul, ol, blockquote)")).toBe("max-width: none;");
    expect(css).toMatch(/@media \(min-width: 768px\) {\s*\.rich-text\[data-start\]\[data-span\] :is\(p, ul, ol, blockquote\) {/);
  });

  // Bernardo, Dec 18, 2026: the summary sits on columns 2 to 9 from 700px, and a cap narrower than those left its words
  // short of the outline the editor draws around it. Body text keeps its rules exactly (the test above).
  it("lets the header's summary fill its columns from 700px, on the page and in the editor's field alike", () => {
    const fills = ".case-header > :is(p, ul, ol, blockquote), header.case-header > blockquote p, .case-header .tiptap.ProseMirror :is(p, ul, ol, blockquote)";
    expect(rule(fills)).toBe("max-width: none;");
    expect(css).toMatch(/@media \(min-width: 700px\) {\s*\.case-header > :is\(p, ul, ol, blockquote\),\s*header\.case-header > blockquote p,\s*\.case-header \.tiptap\.ProseMirror :is\(p, ul, ol, blockquote\) {/);
    // After the cap and the quote's own cap would tie on the page, so order and the extra part decide: it comes after the cap.
    const cap = css.indexOf("max-width: calc(var(--type-reading) * 30);");
    expect(cap).toBeGreaterThan(-1);
    expect(css.indexOf("header.case-header > blockquote p")).toBeGreaterThan(cap);
    // Under 700px the cap is all there is, and it still names the page's summary, a text block and the editor's root.
    expect(rule(".rich-text > :is(p, ul, ol, blockquote), .case-header > :is(p, ul, ol, blockquote), .tiptap.ProseMirror > :is(p, ul, ol, blockquote)")).toBe("max-width: calc(var(--type-reading) * 30);");
    // The eyebrow is a div and the headline an h1: neither is named.
    expect(fills).not.toMatch(/eyebrow|h1/);
  });

  it("gives a blank line one line of height on the page, and drops Puck's grey chip and quote margins on the canvas", () => {
    expect(rule(".rich-text > p:empty:not(:only-child), .case-header > :is(p, ul, ol, blockquote) + p:empty")).toBe("min-height: 1lh;");
    expect(rule(".rich-text .tiptap.ProseMirror code")).toBe("padding: 0; border-radius: 0; background: none;");
    expect(rule(".rich-text .tiptap.ProseMirror > blockquote")).toContain("margin-bottom: 0;");
    expect(rule(":is(.rich-text, .case-header) :is(p, li, h2, h3, h4)")).toBe("white-space: pre-wrap;");
  });
});
