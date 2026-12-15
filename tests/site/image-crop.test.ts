// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { areaOf, boundsOf, boxOf, fit, fitsIn, FULL, MAX_ZOOM, mirrored, move, photoBox, recipeOf, resize, REST, settle, snap, turned, type Box } from "../../components/editor/crop";
import { LightSlider } from "../../components/editor/LightSlider";
import { cropSchema, isEmptyRecipe, recipeSchema } from "../../lib/media/recipe";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PHOTO = { w: 1600, h: 900 };
const STAGE = { w: 800, h: 450 };
const BOUNDS: Box = { x: 0, y: 0, ...STAGE };
const BOX: Box = { x: 200, y: 100, w: 400, h: 200 };
const close = (got: object, want: object) => {
  for (const [key, value] of Object.entries(want)) expect((got as Record<string, number>)[key], key).toBeCloseTo(value, 6);
};

describe("the crop's geometry", () => {
  it("fits the whole photo in the stage and centres it", () => {
    expect(fit(PHOTO, { w: 800, h: 800 })).toEqual({ w: 800, h: 450 });
    close(photoBox({ w: 800, h: 800 }, { w: 800, h: 450 }, REST), { x: 0, y: 175, w: 800, h: 450 });
  });

  it("goes from fractions to pixels and back", () => {
    const photo = photoBox(STAGE, STAGE, { zoom: 2, x: 0.1, y: -0.2 });
    const area = { x: 0.2, y: 0.3, w: 0.4, h: 0.5 };
    close(areaOf(photo, boxOf(photo, area)), area);
  });

  it("drags a corner with the far corner still, and stops at the photo's edge and at the smallest size", () => {
    expect(resize(BOX, "se", 50, 20, BOUNDS, null)).toEqual({ x: 200, y: 100, w: 450, h: 220 });
    expect(resize(BOX, "nw", -900, -900, BOUNDS, null)).toEqual({ x: 0, y: 0, w: 600, h: 300 });
    expect(resize(BOX, "w", 900, 50, BOUNDS, null)).toEqual({ x: 568, y: 100, w: 32, h: 200 });
  });

  it("holds a ratio from every handle, inside the photo", () => {
    for (const handle of ["nw", "n", "ne", "e", "se", "s", "sw", "w"]) {
      for (const [dx, dy] of [[90, 40], [-70, -300], [2000, 2000], [-2000, -2000]]) {
        const next = resize({ x: 200, y: 100, w: 320, h: 180 }, handle, dx, dy, BOUNDS, 16 / 9);
        expect(next.w / next.h, handle).toBeCloseTo(16 / 9, 6);
        expect(fitsIn(BOUNDS, next), handle).toBe(true);
      }
    }
  });

  it("moves the box only as far as the photo goes", () => {
    expect(move(BOX, 10, -10, BOUNDS)).toEqual({ ...BOX, x: 210, y: 90 });
    expect(move(BOX, 999, 999, BOUNDS)).toEqual({ ...BOX, x: 400, y: 250 });
  });

  it("keeps the photo over the box however far it is dragged or zoomed", () => {
    for (const asked of [{ zoom: 0.2, x: 0, y: 0 }, { zoom: 1.5, x: 9, y: -9 }, { zoom: 99, x: -9, y: 9 }]) {
      const view = settle(STAGE, STAGE, BOX, asked);
      expect(view.zoom).toBeGreaterThanOrEqual(1);
      expect(view.zoom).toBeLessThanOrEqual(MAX_ZOOM);
      expect(fitsIn(photoBox(STAGE, STAGE, view), BOX)).toBe(true);
    }
    // Asked for a place it can have, it goes there.
    close(settle(STAGE, STAGE, BOX, { zoom: 2, x: 0.05, y: 0.05 }), { zoom: 2, x: 0.05, y: 0.05 });
  });

  it("keeps the box to the part of the photo on the stage", () => {
    close(boundsOf(STAGE, { x: -100, y: 50, w: 500, h: 900 }), { x: 0, y: 50, w: 400, h: 400 });
  });

  it("snaps to a ratio in real pixels, about the same middle, never off the photo", () => {
    for (const ratio of [16 / 9, 4 / 3, 1]) {
      for (const area of [FULL, { x: 0.7, y: 0, w: 0.3, h: 1 }, { x: 0.4, y: 0.4, w: 0.2, h: 0.2 }]) {
        const next = snap(area, PHOTO, ratio);
        expect((next.w * PHOTO.w) / (next.h * PHOTO.h)).toBeCloseTo(ratio, 6);
        expect(cropSchema.safeParse(next).success).toBe(true);
      }
    }
    const small = snap({ x: 0.4, y: 0.4, w: 0.2, h: 0.2 }, PHOTO, 1);
    close({ x: small.x + small.w / 2, y: small.y + small.h / 2 }, { x: 0.5, y: 0.5 });
  });

  it("comes back after four turns or two mirrors", () => {
    const area = { x: 0.1, y: 0.2, w: 0.3, h: 0.4 };
    close(turned(area), { x: 0.4, y: 0.1, w: 0.4, h: 0.3 });
    close(turned(turned(turned(turned(area)))), area);
    close(mirrored(mirrored(area)), area);
  });

  it("writes a recipe with only what changed, in the server's shape", () => {
    const none = recipeOf({ crop: FULL, rotate: 0, flip: false, adjust: { warmth: 0 } });
    expect(none).toEqual({});
    expect(isEmptyRecipe(none)).toBe(true);
    const some = recipeOf({ crop: { x: 0.1, y: 0, w: 0.5, h: 1 }, rotate: 90, flip: true, adjust: { warmth: 20, black: 0 } });
    expect(some).toEqual({ crop: { x: 0.1, y: 0, w: 0.5, h: 1 }, rotate: 90, flip: true, adjust: { warmth: 20 } });
    expect(recipeSchema.safeParse(some).success).toBe(true);
  });
});

describe("a light slider", () => {
  const box = document.body.appendChild(document.createElement("div"));
  let root: ReturnType<typeof createRoot>;
  afterEach(() => act(() => root.unmount()));
  const mount = (value: number) => {
    const onChange = vi.fn();
    root = createRoot(box);
    act(() => root.render(createElement(LightSlider, { label: "Warmth", value, onChange })));
    return { onChange, input: box.querySelector("input")! };
  };

  it("runs from -100 to 100, named, with its value said with a sign", () => {
    const { input } = mount(-12);
    expect([input.min, input.max, input.value]).toEqual(["-100", "100", "-12"]);
    expect(input.getAttribute("aria-label")).toBe("Warmth");
    expect(input.getAttribute("aria-valuetext")).toBe("−12");
  });

  it("steps 10 with Shift and an arrow, held to the ends, and leaves a plain arrow to the browser", () => {
    const { input, onChange } = mount(95);
    const press = (key: string, shiftKey: boolean) => act(() => void input.dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })));
    press("ArrowRight", true);
    press("ArrowLeft", true);
    press("ArrowLeft", false);
    expect(onChange.mock.calls).toEqual([[100], [85]]);
  });

  it("goes back to 0 on a double-click", () => {
    const { input, onChange } = mount(40);
    act(() => void input.dispatchEvent(new MouseEvent("dblclick", { bubbles: true })));
    expect(onChange).toHaveBeenCalledWith(0);
  });
});
