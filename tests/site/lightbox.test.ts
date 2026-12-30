import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Image } from "../../components/blocks/Image";
import { SlideShow } from "../../components/blocks/SlideShow";
import { FIT, LEAST, MAX, STEPS, drawn, fitted, held, nextStep, pillWidth, pillWords, reachOf, realSlides, seat, stepBy, stepOf, stepsFor, stepWords, transformOf, wheelMove, zoomed } from "../../components/case/lightbox";
import { findLiteralColors } from "./literal-colors";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
const own = css.slice(css.indexOf("/* ==== Lightbox ===="), css.indexOf("/* ==== Editor kit: sign-in"));
const plain = own.replace(/\/\*[\s\S]*?\*\//g, "");
const squash = (value: string) => value.replace(/\s+/g, " ");
const rule = (selector: string) => squash((plain.match(new RegExp(`^${selector.replace(/[.[\]()+*|>:]/g, "\\$&")}\\s*{[^}]*}`, "gm")) ?? []).join("\n"));

const stage = { width: 1200, height: 800 };
const img = { src: "/samples/a.png", alt: "Alt", width: 1600, height: 900 };

describe("the lightbox's arithmetic", () => {
  it("lays its ground as tracing paper: the theme's ground color, see-through, with the draft sheet's blur", () => {
    const ground = own.match(/\.lightbox-ground\s*{([^}]*)}/)![1];
    expect(ground).toMatch(/background:\s*color-mix\(in srgb, var\(--ground\) 88%, transparent\);/);
    expect(ground).toMatch(/backdrop-filter:\s*blur\(6px\);/);
    const sheet = css.match(/\.draft-sheet\s*{([^}]*)}/)![1];
    for (const line of ["background: color-mix(in srgb, var(--ground) 88%, transparent);", "backdrop-filter: blur(6px);"]) expect(sheet).toContain(line);
    // No color of its own: the paper is whatever the theme's ground is.
    expect(ground).not.toMatch(/#[0-9a-f]{3,8}|\brgb|--color-/i);
  });

  it("fits the image whole inside the stage and never draws it above its own pixels", () => {
    expect(fitted({ width: 2400, height: 1200 }, stage)).toEqual({ width: 1200, height: 600 });
    expect(fitted({ width: 1000, height: 2000 }, stage)).toEqual({ width: 400, height: 800 });
    expect(fitted({ width: 300, height: 200 }, stage)).toEqual({ width: 300, height: 200 });
    expect(fitted({ width: 0, height: 0 }, stage)).toEqual({ width: 0, height: 0 });
  });

  it("walks a double tap through 1, 2, 4 and back to fit, and promises a mouse nothing over the open image", () => {
    expect(STEPS).toEqual([1, 2, 4]);
    expect([1, 2, 4].map((step) => nextStep(step))).toEqual([2, 4, 1]);
    expect(nextStep(1.5)).toBe(2);
    expect(nextStep(3)).toBe(4);
    // Bernardo, Dec 29, 2026: "click to zoom should only be on mobile surfaces". The pill promises a click on the
    // page only; over the open image a mouse's click does nothing, and the pill says nothing.
    expect(pillWords(false)).toBe("Click to enlarge");
    expect(pillWords(true)).toBe("");
    const code = read("components/case/Lightbox.tsx");
    expect(code).toMatch(/if \(event\.pointerType === "mouse"\) return;/);
    expect(code).not.toMatch(/Click to zoom|Click to fit/);
    expect(read("components/case/lightbox.ts")).not.toMatch(/"Click to zoom"|"Click to fit"/);
  });

  it("knows the step a free zoom is on, and the next one either way", () => {
    expect(stepOf(2.02)).toBe(2);
    expect(stepOf(1.5)).toBeUndefined();
    expect(stepBy(1, 1)).toBe(2);
    expect(stepBy(2.6, 1)).toBe(4);
    expect(stepBy(4, 1)).toBe(MAX);
    expect(stepBy(2.6, -1)).toBe(2);
    expect(stepBy(1, -1)).toBe(1);
  });

  // Bernardo, Dec 29, 2026: a slide 878 pixels wide, zoomed 4× on a phone, was fuzzy. The zoom stops where one of
  // the file's pixels fills one of the page's.
  it("zooms no further than the file's own pixels", () => {
    const slide = { width: 878, height: 1088 };
    const onPhone = fitted(slide, { width: 390, height: 600 });
    expect(reachOf(slide, onPhone)).toBeCloseTo(878 / onPhone.width, 5);
    expect(reachOf({ width: 2560, height: 1600 }, { width: 390, height: 244 }), "never past the last step").toBe(MAX);
    expect(reachOf(slide, { width: 878, height: 1088 }), "drawn pixel for pixel, it has no zoom").toBe(1);
    expect(reachOf(slide, { width: 878 / (LEAST - 0.01), height: 900 }), "nor for a sliver of one").toBe(1);
    expect(reachOf({ width: 0, height: 0 }, { width: 100, height: 100 }), "an unknown size keeps the usual steps").toBe(MAX);
    expect(stepsFor(4)).toEqual([1, 2, 4]);
    expect(stepsFor(3)).toEqual([1, 2, 3]);
    expect(stepsFor(2.25), "a step close under the last is left out").toEqual([1, 2.25]);
    expect(stepsFor(1.8)).toEqual([1, 1.8]);
    expect(stepsFor(1)).toEqual([1]);
    // Fit is always the first step: a reach just past the least once had no way back from its one zoom.
    expect(stepsFor(1.3)).toEqual([1, 1.3]);
    expect([nextStep(1, stepsFor(1.3)), nextStep(1.3, stepsFor(1.3)), stepBy(1.3, -1, stepsFor(1.3))]).toEqual([1.3, 1, 1]);
    for (let reach = LEAST; reach <= MAX; reach += 0.05) expect(stepsFor(reach)[0], String(reach)).toBe(1);
    expect([4, 2.25, 1.83].map(stepWords)).toEqual(["4×", "2.3×", "1.8×"]);
    const steps = stepsFor(2.25);
    expect([nextStep(1, steps), nextStep(2.25, steps), stepBy(1, 1, steps), stepBy(2.25, 1, steps), stepBy(2.25, -1, steps), stepOf(2.25, steps)]).toEqual([2.25, 1, 2.25, 2.25, 1, 2.25]);
    const stage = { width: 390, height: 600 };
    expect(held({ scale: 9, x: 0, y: 0 }, onPhone, stage, 2.25).scale).toBe(2.25);
    expect(zoomed(FIT, 4, onPhone, stage, { x: 0, y: 0 }, 2.25).scale).toBe(2.25);
    const src = read("components/case/Lightbox.tsx");
    expect(src, "every zoom is held to the image's reach").not.toMatch(/held\([^;]*stageBox\(\)\)/);
    expect(src).toContain("reach = reachOf(natural, size);");
    expect(css).toMatch(/\.lightbox-steps\[hidden\] \{\s*display: none;\s*\}/);
    expect(css).toMatch(/\.lightbox-stage\[data-flat\] \{\s*cursor: default;\s*\}/);
  });

  it("holds a view inside its limits: no edge of a larger image comes inside the stage", () => {
    const image = { width: 1200, height: 600 };
    expect(held({ scale: 0.4, x: 90, y: 90 }, image, stage)).toBe(FIT);
    expect(held({ scale: 9, x: 0, y: 0 }, image, stage).scale).toBe(MAX);
    // At 2x the image is 2400 by 1200: 600 of reach sideways, 200 up and down.
    expect(held({ scale: 2, x: 5000, y: -5000 }, image, stage)).toEqual({ scale: 2, x: 600, y: -200 });
    // An image no taller than the stage at this scale does not move up or down at all.
    expect(held({ scale: 2, x: 0, y: 300 }, { width: 1200, height: 300 }, stage).y).toBe(0);
  });

  it("zooms on the spot under the pointer", () => {
    const image = { width: 1200, height: 600 };
    const at = { x: 200, y: 100 };
    const view = zoomed(FIT, 2, image, stage, at);
    // The image point that was under the pointer still is: (at - shift) / scale is the same before and after.
    expect((at.x - view.x) / view.scale).toBeCloseTo(at.x);
    expect((at.y - view.y) / view.scale).toBeCloseTo(at.y);
    expect(zoomed(view, 1, image, stage, at)).toBe(FIT);
    expect(zoomed(FIT, 2, image, stage)).toEqual({ scale: 2, x: 0, y: 0 });
  });

  it("finds where an image is really drawn in its box", () => {
    const box = { left: 100, top: 50, width: 800, height: 400 };
    // A slide: whole inside the box, air at the sides.
    expect(drawn(box, { width: 400, height: 400 }, "contain")).toEqual({ left: 300, top: 50, width: 400, height: 400 });
    // A block image with a shape of its own: it covers the box and runs past it.
    expect(drawn(box, { width: 400, height: 400 }, "cover")).toEqual({ left: 100, top: -150, width: 800, height: 800 });
    expect(drawn(box, { width: 400, height: 400 }, "fill")).toBe(box);
  });

  it("seats the open image over the small one, and writes the transform that does it", () => {
    const image = { width: 1000, height: 500 };
    const stageBox = { left: 0, top: 100, width: 1200, height: 800 };
    const view = seat({ left: 100, top: 300, width: 500, height: 250 }, image, stageBox);
    expect(view).toEqual({ scale: 0.5, x: -250, y: -75 });
    // The image's top left sits on the stage's center before the transform.
    expect(transformOf(view, image)).toBe("translate(-500px, -200px) scale(0.5)");
    expect(transformOf(FIT, image)).toBe("translate(-500px, -250px) scale(1)");
  });

  it("sizes the pill for its words and leaves the slide show's loop copies out", () => {
    expect(pillWidth("Click to open")).toBe(136);
    expect(pillWidth("Click to enlarge")).toBeGreaterThan(pillWidth("Click to open"));
    expect(realSlides(["c", 1, 2, 3, "c"], 3)).toEqual([1, 2, 3]);
    expect(realSlides([1, 2, 3], 3)).toEqual([1, 2, 3]);
  });
});

describe("the magnifier on a figure", () => {
  const button = (label: string) => `<button type="button" class="zoom-open" aria-label="${label}">`;
  const image = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(Image, { id: "i", image: img, size: "wide", ...props } as Parameters<typeof Image>[0]));
  const show = (props: Record<string, unknown>) => renderToStaticMarkup(createElement(SlideShow, { slides: [{ image: img, caption: "One" }, { image: img }], ...props } as Parameters<typeof SlideShow>[0]));

  it("is the last thing in a public image's figure, after its caption", () => {
    const html = image({ caption: "A caption" });
    expect(html).toContain(`</figcaption>${button("See this image larger")}`);
    expect(html).toMatch(/<\/button><\/figure>$/);
    expect(html.match(/zoom-open/g)).toHaveLength(1);
  });

  it("is left off a linked image, an empty slot and anything in the editor", () => {
    expect(image({ link: "https://example.com" })).not.toContain("zoom-open");
    expect(image({ image: { ...img, src: "" } })).not.toContain("zoom-open");
    expect(image({ puck: { isEditing: true } })).not.toContain("zoom-open");
    expect(show({ editing: true })).not.toContain("zoom-open");
    expect(show({ slides: [] })).not.toContain("zoom-open");
  });

  it("is the last thing in a public slide show's figure", () => {
    const html = show({});
    expect(html).toContain(button("See this slide show larger"));
    expect(html).toMatch(/<\/button><\/figure>$/);
  });
});

describe("the lightbox's styles", () => {
  it("keep a figure as it was until the lightbox is mounted", () => {
    expect(rule(".zoom-open")).toBe(".zoom-open { display: none; }");
    for (const selector of plain.match(/^[^@{}\n][^{}]*(?={)/gm) ?? []) {
      if (/zoom-open|figure:has/.test(selector) && squash(selector).trim() !== ".zoom-open") expect(selector).toMatch(/:root\[data-zoom\]/);
    }
  });

  it("show the magnifier to a finger and the keyboard, and let a mouse press through it", () => {
    expect(rule(":root[data-zoom] .zoom-open")).toMatch(/width: 44px; height: 44px;/);
    expect(rule(":root[data-zoom] .zoom-open")).not.toMatch(/opacity|pointer-events/);
    expect(squash(plain)).toContain("@media (hover: hover) and (pointer: fine) { :root[data-zoom] .zoom-open:not(:focus-visible) { opacity: 0; pointer-events: none; } }");
  });

  it("lock the page behind the open image and stop the motion for reduced motion", () => {
    expect(rule(":root[data-lightbox]")).toMatch(/overflow: hidden;/);
    expect(plain).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("use the theme's tokens, never a color of their own", () => {
    expect(findLiteralColors(plain, true)).toEqual([]);
  });

  it("is mounted by the public case study layout only", () => {
    expect(read("app/(site)/work/[slug]/layout.tsx")).toContain("<Lightbox />");
    expect(read("lib/puck/frames.tsx")).not.toContain("Lightbox");
  });
});

// Bernardo, Dec 29, 2026: "zoom works but pan does not when a user has zoomed in". Two fingers on a trackpad zoomed.
describe("what a wheel event asks of the open image", () => {
  const event = (over: Partial<Parameters<typeof wheelMove>[0]>) => ({ deltaX: 0, deltaY: 0, deltaMode: 0, ctrlKey: false, metaKey: false, ...over });
  it("moves the image the way the fingers go, for a swipe and for a wheel's notch alike", () => {
    expect(wheelMove(event({ deltaY: 4 }), 600)).toEqual({ x: 0, y: -4 });
    expect(wheelMove(event({ deltaX: -31, deltaY: 2 }), 600)).toEqual({ x: 31, y: -2 });
    // Chrome's notch, a Mac's accelerated one and Safari's are all just a move.
    expect(wheelMove(event({ deltaY: 100 }), 600)).toEqual({ x: 0, y: -100 });
    expect(wheelMove(event({ deltaY: 4.0002 }), 600)).toEqual({ x: 0, y: -4.0002 });
  });
  it("turns lines and pages into pixels (Firefox's wheel counts in lines)", () => {
    expect(wheelMove(event({ deltaY: 3, deltaMode: 1 }), 600)).toEqual({ x: 0, y: -48 });
    expect(wheelMove(event({ deltaY: 1, deltaMode: 2 }), 600)).toEqual({ x: 0, y: -600 });
  });
  it("zooms for a pinch and for Command with the wheel: in for fingers apart, out for together", () => {
    const pinchOut = wheelMove(event({ deltaY: -10, ctrlKey: true }), 600);
    const pinchIn = wheelMove(event({ deltaY: 10, ctrlKey: true }), 600);
    expect("zoom" in pinchOut && pinchOut.zoom).toBeCloseTo(Math.exp(0.1), 6);
    expect("zoom" in pinchIn && pinchIn.zoom).toBeLessThan(1);
    const command = wheelMove(event({ deltaY: -100, metaKey: true }), 600);
    expect("zoom" in command && command.zoom).toBeCloseTo(Math.exp(0.2), 6);
    // A line-mode wheel with Ctrl zooms by its pixels, not by a sliver.
    const lines = wheelMove(event({ deltaY: -1, deltaMode: 1, ctrlKey: true }), 600);
    expect("zoom" in lines && lines.zoom).toBeCloseTo(Math.exp(0.16), 6);
    // One event is a quarter at most, either way: a wheel's notch with Ctrl is a step, not a leap to the end.
    const notch = wheelMove(event({ deltaY: -100, ctrlKey: true }), 600);
    const back = wheelMove(event({ deltaY: 300, ctrlKey: true }), 600);
    expect("zoom" in notch && notch.zoom).toBeCloseTo(Math.exp(0.25), 6);
    expect("zoom" in back && back.zoom).toBeCloseTo(Math.exp(-0.25), 6);
  });
});
