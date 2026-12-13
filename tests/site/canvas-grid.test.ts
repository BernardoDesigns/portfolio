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

  it("holds a divider's room on the zone's child, where the grid reads it, and not twice", () => {
    for (const [size, px] of [["sm", 24], ["md", 48], ["lg", 96]] as const) {
      const room = rules.find((r) => r.selector.includes(`[data-puck-dropzone] > :has(> .editor-block > .divider-${size})`))!;
      expect(room.body).toMatch(new RegExp(`margin-block: calc\\(${px}px - var\\(--block-gap\\)\\);`));
    }
    expect(rules.find((r) => r.selector === "[data-puck-dropzone] > * > .editor-block:has(> .divider)")!.body).toMatch(/margin-block: 0;/);
  });

  // A grid item doesn't collapse margins, so a margin on the frame inside the cms wrapper breaks the room under the rule.
  it("never puts a divider's room back on the frame inside the zone: there the frame's margin is only ever zero", () => {
    // The rules that end on the frame itself, inside the zone: the last compound of the selector is .editor-block.
    const onFrame = rules.filter((r) => r.selector.includes(ZONE) && /\.editor-block(?:\[[^\]]*\]|:has\([^)]*\))*$/.test(r.selector) && /margin-block/.test(r.body));
    expect(onFrame.length).toBeGreaterThan(0);
    for (const { selector, body } of onFrame) expect(body, selector).toMatch(/margin-block: 0;/);
    // And the room is held by the wrapper, the zone's direct child, for all three sizes.
    const onWrapper = rules.filter((r) => /\[data-puck-dropzone\] > :has\(> \.editor-block > \.divider-(?:sm|md|lg)\)$/.test(r.selector));
    expect(onWrapper).toHaveLength(3);
  });
});

describe("Puck's own stylesheet", () => {
  const specificity = (selector: string) => {
    const stripped = selector.replace(/:(?:not|is|has|where)\(([^)]*)\)/g, " $1 ");
    const ids = (stripped.match(/#[\w-]+/g) ?? []).length;
    const classes = (stripped.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) ?? []).length;
    return [ids, classes];
  };
  const puck = rulesOf(read("node_modules/@puckeditor/core/dist/index.css")).filter((r) => /DropZone|puck-dropzone/.test(r.selector));
  const OURS = specificity(".case-study [data-puck-dropzone]");

  it("sets no display and no grid columns on a drop zone", () => {
    expect(puck.length).toBeGreaterThan(0);
    for (const { selector, body } of puck) expect(body, selector).not.toMatch(/(?:^|[;\s])(?:display|grid-template-columns|grid-column|row-gap|align-items)\s*:/);
  });

  it("has no drop zone rule that outranks ours on a property we set", () => {
    const ours = /display|grid-template-columns|row-gap|align-items|padding/;
    for (const { selector } of puck.filter((r) => ours.test(r.body))) {
      const [ids, classes] = specificity(selector);
      expect(ids === 0 && classes <= OURS[1], selector).toBe(true);
    }
  });
});
