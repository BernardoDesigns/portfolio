import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SlideShow } from "../../components/blocks/SlideShow";
import { findLiteralColors } from "./literal-colors";

const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
const own = css.slice(css.indexOf("/* ==== Slide show ===="), css.indexOf("/* ==== Lightbox ===="));
const plain = own.replace(/\/\*[\s\S]*?\*\//g, "");
const squash = (value: string) => value.replace(/\s+/g, " ");

const wide = { src: "/samples/a.png", alt: "A wide one", width: 1600, height: 900 };
const tall = { src: "/samples/b.png", alt: "", width: 900, height: 1600 };
const render = (props: Parameters<typeof SlideShow>[0]) => renderToStaticMarkup(createElement(SlideShow, props));
const three = [{ image: wide, caption: "First" }, { image: tall }, { image: wide, caption: "Third" }];

describe("the slide show block", () => {
  it("is one figure: the images in one box, then arrows and count, pips, and the captions under them", () => {
    const html = render({ slides: three });
    expect(html).toMatch(/^<figure class="slide-show"><div class="slide-box"/);
    expect(html.match(/class="slide" /g)).toHaveLength(3);
    const order = ["slide-view", "slide-nav", "slide-pips", "slide-captions"].map((name) => html.indexOf(`class="${name}"`));
    expect(order.every((at) => at > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("names itself, its two arrows and its place to a screen reader", () => {
    const html = render({ slides: three });
    expect(html).toContain('aria-roledescription="slide show" aria-label="Slide show, 3 images"');
    expect(html).toContain('aria-label="Previous image"');
    expect(html).toContain('aria-label="Next image"');
    expect(html).toMatch(/<span class="slide-count" aria-live="polite" aria-atomic="true"><span class="sr-only">Image <\/span>1 <span aria-hidden="true">\/<\/span><span class="sr-only">of<\/span> 3<\/span>/);
    // Only the image on show is read, and only its caption.
    expect(html.match(/class="slide" data-slide="\d" role="group" aria-roledescription="slide" aria-label="\d of 3"( aria-hidden="true")?/g)?.map((cell) => cell.endsWith('aria-hidden="true"'))).toEqual([false, true, true]);
    expect(html).toContain('<p data-on="">First</p><p aria-hidden="true"></p><p aria-hidden="true">Third</p>');
  });

  it("makes an animation wait on its first frame: the server's page gives every device the still, and the box lets the slide on show go", () => {
    const moving = { ...wide, src: `/media/atlas/${"a".repeat(24)}-anim.webp` };
    const html = render({ slides: [{ image: moving }, { image: wide }, { image: moving }] });
    // No media on the first frame's source: it matches everyone until the box gives it the less-motion one.
    expect(html.match(/<source data-waits="" srcSet="\/media\/atlas\/a{24}-anim-still\.webp"\/>/g)).toHaveLength(2);
    expect(html).not.toContain("prefers-reduced-motion");
  });

  it("draws one pip per image and marks the first", () => {
    const pips = /<div class="slide-pips" aria-hidden="true">(.*?)<\/div>/.exec(render({ slides: three }))![1];
    expect(pips).toBe('<span data-on=""></span><span></span><span></span>');
  });

  it("leaves the captions out when no image has one, and keeps the place for them while editing", () => {
    const bare = [{ image: wide }, { image: tall }];
    expect(render({ slides: bare })).not.toContain("slide-captions");
    expect(render({ slides: bare, editing: true })).toContain("slide-captions");
  });

  it("sets the box from the first image, never taller than 4 to 3, or from the shape it was given", () => {
    expect(render({ slides: three })).toContain(`--shape:${1600 / 900}`);
    expect(render({ slides: [{ image: tall }, { image: wide }] })).toContain(`--shape:${4 / 3}`);
    expect(render({ slides: three, shape: 2 })).toContain("--shape:2");
  });

  it("carries its place on the grid", () => {
    expect(render({ slides: three, placement: { start: 2, span: 10 } })).toMatch(/^<figure class="slide-show" data-start="2" data-span="10">/);
  });

  it("is an empty slot with its name while it holds no image, and says how to fill it only in the editor", () => {
    const empty = render({ slides: [] });
    expect(empty).toContain("Slide show");
    expect(empty).not.toContain("slide-box");
    expect(empty).not.toContain("Drop images here");
    expect(render({ slides: [], editing: true })).toContain("Drop images here, or click to choose files");
  });
});

describe("the slide show's rules", () => {
  it("shows every image whole: contained, never cropped", () => {
    expect(squash(plain)).toMatch(/\.slide img\s*{[^}]*object-fit: contain;/);
    expect(plain).not.toMatch(/object-fit: cover/);
  });

  it("turns by the browser's own scroll snap, with no bar", () => {
    expect(squash(plain)).toMatch(/\.slide-view\s*{[^}]*scroll-snap-type: x mandatory;/);
    expect(squash(plain)).toMatch(/\.slide\s*{[^}]*scroll-snap-align: (start|center);/);
    expect(plain).toMatch(/scrollbar-width: none;/);
  });

  it("shows arrows to a mouse and pips to a finger, by the screen first and then by what touched it", () => {
    expect(squash(plain)).toMatch(/\.slide-pips\s*{\s*display: none;/);
    const coarse = /@media \(hover: none\), \(pointer: coarse\)\s*{([\s\S]*?)\n}/.exec(plain)![1];
    expect(squash(coarse)).toMatch(/\.slide-box:not\(\[data-input="mouse"\]\) \.slide-pips\s*{\s*display: flex;/);
    expect(squash(coarse)).toMatch(/\.slide-box:not\(\[data-input="mouse"\]\) \.slide-nav\s*{\s*position: absolute; width: 1px; height: 1px;/);
    expect(squash(plain)).toMatch(/\n?\.slide-box\[data-input="touch"\] \.slide-pips\s*{\s*display: flex;/);
    // The arrows are put out of sight, never out of the page: a screen reader and a keyboard still have them.
    expect(plain).not.toMatch(/\.slide-nav\s*{[^}]*display: none/);
  });

  it("draws only the slide on show once the show is at rest, and every slide on the server's page", () => {
    expect(squash(plain)).toContain('.slide-view[data-still] .slide[aria-hidden="true"] { visibility: hidden; }');
    expect(render({ slides: three })).not.toContain("data-still");
  });

  it("moves nothing but the pips' fade, on the pour's time and curve, and not at all under reduced motion", () => {
    expect(plain.match(/transition:[^;]+;/g)).toEqual(["transition: opacity var(--duration-pour) var(--ease-pour);", "transition: none;"]);
    expect(plain).not.toMatch(/animation|@keyframes|(?<!over)scroll-behavior/);
    const reduced = plain.slice(plain.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(squash(reduced)).toMatch(/\.slide-pips span\s*{\s*transition: none;/);
  });

  it("holds the page still as the slides turn: every caption shares one cell", () => {
    expect(squash(plain)).toMatch(/\.slide-captions > p\s*{\s*grid-area: 1 \/ 1; margin: 0; visibility: hidden;/);
    expect(squash(plain)).toMatch(/\.slide-captions > p\[data-on\]\s*{\s*visibility: visible;/);
    // Centered under the image, as the arrows are (Bernardo, Dec 29, 2026).
    expect(squash(plain)).toMatch(/\.slide-captions\s*{[^}]*text-align: center;/);
  });

  it("names no color of its own", () => {
    expect(findLiteralColors(own, true)).toEqual([]);
  });

  it("on a phone a box of tall images is as tall as they ask, up to 85% of the screen (Bernardo, Dec 30, 2026)", () => {
    // A wide box set on a desktop, every image in it tall: the phone's shape is theirs.
    const talls = render({ slides: [{ image: tall }, { image: tall }], shape: 1.72 });
    expect(talls).toContain('style="--shape:1.72;--shape-phone:0.5625"');
    expect(talls).toContain('data-phone-shape=""');
    // The canvas draws it too: the editor on a phone shows what visitors see. Its frame takes the height points away there.
    const canvas = render({ slides: [{ image: tall }, { image: tall }], shape: 1.72, editing: true });
    expect(canvas).toContain('data-phone-shape=""');
    expect(canvas).toContain("--shape:1.72;--shape-phone:0.5625");
    // A wide image among them: a taller box would band it, so the box keeps its shape.
    expect(render({ slides: three, shape: 1.72 })).not.toContain("phone-shape");
    // No image taller than the box: nothing for a phone to change, and no second number on the page.
    const wides = render({ slides: [{ image: wide }, { image: wide }], shape: 1.5 });
    expect(wides).toContain('style="--shape:1.5"');
    expect(wides).not.toContain("--shape-phone");
    // A box dragged taller than every image keeps its own shape.
    expect(render({ slides: [{ image: tall }, { image: tall }], shape: 0.5 })).not.toContain("--shape-phone");
    // Only a show that carries the phone's shape is touched there: every other box, and its height, stays as set.
    const phone = squash(plain.match(/@media \(width < 700px\) and \(orientation: portrait\) \{\s*\.slide-view\[data-phone-shape\] \{[^}]*\}\s*\}/)?.[0] ?? "");
    expect(phone).toBe("@media (width < 700px) and (orientation: portrait) { .slide-view[data-phone-shape] { aspect-ratio: var(--shape-phone); min-width: 100%; max-height: 85vh; max-height: 85svh; } }");
    expect(plain).not.toMatch(/\.slide-view \{[^}]*max-height/);
    // The desktop's rule is untouched and comes first.
    expect(plain.indexOf("aspect-ratio: var(--shape);")).toBeLessThan(plain.indexOf("aspect-ratio: var(--shape-phone);"));
    expect(plain.indexOf("aspect-ratio: var(--shape);")).toBeGreaterThan(-1);
  });
});
