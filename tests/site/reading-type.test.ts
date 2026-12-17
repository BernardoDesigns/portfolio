import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MetricValue, splitMetric } from "../../components/blocks/MetricValue";

const css = readFileSync("app/globals.css", "utf8").replace(/\s+/g, " ");
const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";
const html = (value: Parameters<typeof MetricValue>[0]["value"]) => renderToStaticMarkup(createElement(MetricValue, { value }));

describe("splitMetric", () => {
  it("takes everything after the last digit as the unit, and keeps a leading sign with the number", () => {
    expect(splitMetric("+17.3%")).toEqual({ number: "+17.3", unit: "%" });
    expect(splitMetric("-21.8%")).toEqual({ number: "-21.8", unit: "%" });
    expect(splitMetric("3.18x")).toEqual({ number: "3.18", unit: "x" });
    expect(splitMetric("14+ min")).toEqual({ number: "14", unit: "+ min" });
    expect(splitMetric("4:40 min")).toEqual({ number: "4:40", unit: " min" });
    expect(splitMetric("$650M")).toEqual({ number: "$650", unit: "M" });
  });

  it("finds no unit in a bare number or in words with no digit", () => {
    expect(splitMetric("0")).toEqual({ number: "0", unit: "" });
    expect(splitMetric("12,400")).toEqual({ number: "12,400", unit: "" });
    expect(splitMetric("First Designer")).toEqual({ number: "First Designer", unit: "" });
    expect(splitMetric("")).toEqual({ number: "", unit: "" });
  });
});

describe("MetricValue", () => {
  it("sets the unit in its own span, so the cell still reads as the value as typed", () => {
    expect(html("+17.3%")).toBe('+17.3<span class="metric-unit">%</span>');
    expect(html("0")).toBe("0");
    expect(html("Easiest path to yes")).toBe("Easiest path to yes");
  });

  it("renders an in-place field from /edit untouched, so typing never meets the split", () => {
    const field = createElement("span", { contentEditable: true, suppressContentEditableWarning: true }, "+17.3%");
    expect(html(field)).toMatch(/^<span contentEditable="true">\+17\.3%<\/span>$/i);
  });

  it("draws the page's split beside Puck's field on /edit, never inside it, and hides it from screen readers", () => {
    const Field = ({ value }: { value: string }) => createElement("span", { contentEditable: "plaintext-only", suppressContentEditableWarning: true }, value);
    expect(html(createElement(Field, { value: "4:40 min" }))).toMatch(
      /^<span class="metric-edit"><span class="metric-field"><span contentEditable="plaintext-only">4:40 min<\/span><\/span><span class="metric-shown" aria-hidden="true">4:40<span class="metric-unit"> min<\/span><\/span><\/span>$/i,
    );
    // The same wrapper with no unit, so typing one never remounts the field and loses the caret.
    expect(html(createElement(Field, { value: "4" }))).toMatch(/^<span class="metric-edit"><span class="metric-field">/);
  });
});

describe("reading type CSS", () => {
  it("shows the field and not the split while a number on /edit holds the caret", () => {
    expect(rule(".metric-edit:has(.metric-unit):not(:focus-within) > .metric-field")).toMatch(/position: absolute; inset: 0; overflow: clip; overflow-clip-margin: 0\.5rem; color: transparent;/);
    expect(rule(".metric-edit:has(.metric-unit) > .metric-shown")).toMatch(/display: inline;/);
    expect(rule(".metric-edit:has(.metric-unit):focus-within > .metric-shown")).toMatch(/display: none;/);
  });

  it("sets the unit at 46 percent, hung from the top of the digits", () => {
    expect(rule(".case-header > dl dd .metric-unit")).toMatch(/display: inline-block;.*font-size: 0\.46em; line-height: 1; vertical-align: top; margin-top: 0\.12em;/);
  });

  it("starts every list's mark on the paragraphs' seam, with the item's text one mark to its right", () => {
    const text = ":is(.rich-text, .case-header)";
    expect(rule(`${text} :is(ul, ol) > li`)).toMatch(
      /display: grid; grid-template-columns: calc\(0\.6 \* var\(--type-mono-max\)\) minmax\(0, 1fr\); column-gap: 0\.6em; align-items: baseline;/,
    );
    // Nothing pulls the item into the gutter, and a list of ten or more numbers gets a two-glyph column.
    expect(rule(`${text} :is(ul, ol) > li`)).not.toMatch(/margin-left/);
    expect(rule(`${text} ol:has(> li:nth-child(10)) > li`)).toMatch(/grid-template-columns: calc\(1\.2 \* var\(--type-mono-max\)\) minmax\(0, 1fr\);/);
    expect(rule(`${text} :is(ul, ol) > li::before`)).toMatch(/grid-column: 1; grid-row: 1; justify-self: start; font-family: var\(--font-mono\); font-size: var\(--type-mono-max\);/);
    // A bullet is a bold +, hidden from screen readers; no filled square is left. A number is the item's count.
    expect(rule(`${text} ul > li::before`)).toMatch(/content: "\+"; content: "\+" \/ ""; font-weight: 700;/);
    expect(rule(`${text} ul > li::before`)).not.toMatch(/background/);
    expect(rule(`${text} ol > li::before`)).toMatch(/content: counter\(item\);/);
  });

  it("sets a quote as board 35 on the public page and in the editor, over Puck's own quote rule", () => {
    const editing = ".rich-text .tiptap.ProseMirror > blockquote";
    expect(rule(`:is(.rich-text, .case-header) > blockquote, ${editing}`)).toMatch(/border-left: 3px solid var\(--fg\); padding-right: 0;/);
    expect(rule(":is(.rich-text, .case-header, .ProseMirror) > blockquote em")).toMatch(/font-family: var\(--font-sans\); font-style: normal;/);
    expect(rule(":is(.rich-text, .case-header, .ProseMirror) > blockquote > p:last-child:not(:first-child)")).toMatch(
      /font-family: var\(--font-mono\); font-size: var\(--mono-size\); font-style: normal;.*text-transform: uppercase;/,
    );
    // Puck styles a quote in its inline editor with a hashed class and two more: ours carries three classes, so it wins in any order.
    const puck = readFileSync("node_modules/@puckeditor/core/dist/no-external.css", "utf8");
    const theirs = /(\._RichTextEditor_\w+ \.rich-text blockquote) {[^}]*border-left/.exec(puck)?.[1];
    expect(theirs).toBeTruthy();
    const classes = (selector: string) => selector.match(/\.[\w-]+/g)!.length;
    expect(classes(editing)).toBeGreaterThan(classes(theirs!));
  });
});
