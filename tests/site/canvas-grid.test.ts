import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Editor canvas grid (docs/specs/editor-canvas-grid.md): the canvas places blocks with the public page's rules, not a copy of them.
const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

// Every innermost rule of a stylesheet, media blocks flattened: its selector list and its declarations.
const rulesOf = (sheet: string) => [...sheet.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));

const ARTICLE = /(?:^|[^\w-])article(?![\w-])/;
const ZONE = "[data-puck-dropzone]";
// What lays blocks out: the grid itself, its gap and alignment, and where an item sits.
const LAYS_OUT = /display: grid|row-gap|align-items|grid-column/;

describe("the canvas grid and the public grid", () => {
  const rules = rulesOf(read("app/globals.css"));
  const grid = rules.filter((r) => LAYS_OUT.test(r.body) && (ARTICLE.test(r.selector) || r.selector.includes(ZONE)));

  it("names the article and the drop zone together in every rule that lays blocks out", () => {
    expect(grid.length).toBeGreaterThan(20);
    for (const { selector, body } of grid) {
      // The two tracks differ on purpose: the article draws the 12 columns and the zone takes them (subgrid).
      if (/grid-template-columns/.test(body)) continue;
      expect(selector, `${selector} { ${body.trim()} }`).toMatch(/:is\(article, \[data-puck-dropzone\]\)/);
    }
  });

  it("gives the zone the article's tracks, and keeps the bottom padding on the article", () => {
    const own = (parent: string) => rules.filter((r) => r.selector === `.case-study ${parent}`).map((r) => r.body).join("");
    expect(own("[data-puck-dropzone]")).toMatch(/grid-template-columns: subgrid;/);
    expect(own("article")).toMatch(/repeat\(var\(--seam-columns\), minmax\(0, 1fr\)\)/);
    expect(own("article")).toMatch(/padding-bottom/);
    expect(own("[data-puck-dropzone]")).not.toMatch(/padding/);
  });

  it("places only the zone's direct child: no rule reaches a block root inside the frame", () => {
    for (const { selector } of grid.filter((r) => /data-start|data-span/.test(r.selector))) expect(selector).toMatch(/\) > \[data-(?:start|span)/);
  });

  it("sets no width and no left margin on a frame inside a placed zone child, and keeps the rule for a frame with no zone", () => {
    const frame = rules.filter((r) => r.selector === ".editor-block[data-span]");
    expect(frame[0].body).toMatch(/width: calc\(100% \* var\(--frame-span\) \/ 12\);\s*margin-left: calc/);
    const fills = rules.find((r) => r.selector === "[data-puck-dropzone] > * > .editor-block[data-span]")!;
    expect(fills.body).toMatch(/width: auto;\s*margin-left: 0;/);
  });

  it("gives a divider its gap back by one rule, for the article's child and the zone's alike, and puts none on the frame inside", () => {
    const of = (end: string) => rules.filter((r) => r.selector.startsWith(".case-study :is(article, [data-puck-dropzone]) > :is(.divider,") && r.selector.endsWith(end));
    const divider = ":is(.divider, :has(> .divider), :has(> .editor-block > .divider))";
    expect(of(`> ${divider}`).map((r) => r.body.trim())).toEqual(["margin-top: 0;"]);
    expect(of(":not(:last-child)").map((r) => r.body.trim())).toEqual(["margin-bottom: calc(-1 * var(--block-gap));"]);
    // Two in a row: the first took the gap back, so the second keeps its own.
    expect(of(`+ ${divider}`).map((r) => r.body.trim())).toEqual(["margin-top: var(--block-gap);"]);
    // A grid item doesn't collapse margins, so one on the frame inside the zone's child would count twice.
    expect(rules.filter((r) => r.selector.includes(".editor-block:has(") && /divider/.test(r.selector) && /margin/.test(r.body))).toEqual([]);
  });
});
