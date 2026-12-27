import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { PIN_ROOF, PINNED, pinPoint } from "../pin";
import { UNDER_DOT } from "../pointer-yields";

const css = fs.readFileSync("app/globals.css", "utf8");

describe("the pinned edit dot", () => {
  it("sits on the middle of the selected block's top edge: off the corner points and the handle at the left", () => {
    expect(pinPoint({ top: 300, bottom: 500, left: 100, width: 600 })).toEqual({ x: 400, y: 300 });
    // In a canvas iframe the frame's own place in the window is added.
    expect(pinPoint({ top: 300, bottom: 500, left: 100, width: 600 }, { left: 10, top: 40 })).toEqual({ x: 410, y: 340 });
  });

  it("stays whole at the top of the window while a tall block's top is out of view, and leaves with the block's foot", () => {
    expect(pinPoint({ top: 4, bottom: 500, left: 0, width: 200 }).y).toBe(PIN_ROOF);
    expect(pinPoint({ top: -400, bottom: 500, left: 0, width: 200 }).y).toBe(PIN_ROOF);
    expect(pinPoint({ top: -400, bottom: 8, left: 0, width: 200 }).y).toBe(8);
    expect(pinPoint({ top: -400, bottom: -90, left: 0, width: 200 }).y).toBe(-90);
  });

  it("while it is pinned the stylesheet hides no cursor: the dot is off the mouse", () => {
    expect(PINNED).toBe("data-edit-pinned");
    expect(UNDER_DOT.startsWith(`[data-edit-canvas]:not([${PINNED}]) `)).toBe(true);
    // The one rule that hides the cursor, and the one that hides the dot over the page's own links, both stand down.
    expect(css.match(/cursor: none;/g)!.length).toBeGreaterThan(0);
    expect(css).toContain(`[data-edit-canvas]:not([${PINNED}]) :is(\n    input, textarea`);
    expect(css).toMatch(/\[data-edit-canvas\]:not\(\[data-edit-pinned\]\):has\([^{]+:hover\) \.pointer-dot \{\s+opacity: 0;/);
    expect(css).not.toMatch(/\[data-edit-canvas\]:has\([^{]+:hover\) \.pointer-dot/);
  });
});
