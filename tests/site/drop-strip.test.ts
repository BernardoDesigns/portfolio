import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Drag beside, the kit half (docs/specs/drag-beside-kit.md): the strip's look, the hover outline in a pair, and the carry.
const root = path.resolve(__dirname, "../..");
const file = (name: string) => readFileSync(path.join(root, name), "utf8");
const css = file("app/globals.css").replace(/\/\*[\s\S]*?\*\//g, "");
const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: selector.trim(), body }));
const body = (selector: string) => rules.filter((r) => r.selector === selector).map((r) => r.body).join("");

describe("the drop strip", () => {
  const strip = body(".editor-strip");

  it("draws a dashed 1px Ink edge inside its own box, over the seam tone, so it trades in dark", () => {
    expect(strip).toMatch(/box-sizing: border-box;/);
    expect(strip).toMatch(/border: var\(--rule-divider\) dashed var\(--fg\);/);
    expect(strip).toMatch(/background: var\(--color-seam\);/);
    expect(strip).not.toMatch(/#|rgb|hsl|outline-offset/);
  });

  it("takes no pointer, has no motion, sets its label in the chrome mono and keeps it inside its box", () => {
    expect(strip).toMatch(/pointer-events: none;/);
    expect(strip).toMatch(/overflow: hidden;/);
    expect(strip).toMatch(/font-family: var\(--font-mono\);/);
    expect(strip).not.toMatch(/transition|animation|transform/);
    for (const [, size] of strip.matchAll(/font-size: ([^;]+);/g)) expect(size).toMatch(/^1[2-6]px$/);
  });

  it("is drawn from 768 and not under it, and is placed from the drop zone's top left", () => {
    expect(strip).toMatch(/display: none;/);
    expect(strip).toMatch(/position: absolute;/);
    expect(css).toMatch(/@media \(min-width: 768px\)\s*{\s*\.editor-strip\s*{\s*display: block;/);
    expect(body(".case-study [data-puck-dropzone]")).toMatch(/position: relative;/);
  });
});

describe("the hover outline", () => {
  it("sits 1px inside a block placed in the drop zone, and keeps the 4px for a block with no placement", () => {
    expect(body("[data-edit-canvas] [data-puck-dropzone] > [data-start] > .editor-block[data-edit-hover]")).toMatch(/--hover-inset: calc\(var\(--rule-divider\) \* -1\);/);
    expect(body("[data-edit-canvas] [data-edit-hover]")).toMatch(/outline-offset: var\(--hover-inset, 4px\);/);
  });

  it("is drawn on no block but the carried one while a block is carried", () => {
    expect(body("[data-edit-canvas]:has([data-carried]) [data-edit-hover]:not([data-carried])")).toMatch(/--hover-edge: transparent;/);
  });
});

describe("direction.md", () => {
  const direction = file("docs/direction.md");
  const palette = (token: string) => direction.split("\n").find((line) => line.startsWith(`- ${token}`)) ?? "";

  it("names the strip's outline and fill in the Ink palette line and in the editor chrome section", () => {
    expect(palette("#111110 Ink")).toMatch(/drop strip's fill at 9 percent opacity and its dashed 1px outline/);
    const chrome = direction.split("## Editor chrome")[1].split("\n## ")[0];
    expect(chrome).toMatch(/drop strip/);
    expect(chrome).toMatch(/dashed 1px Ink outline/);
  });
});
