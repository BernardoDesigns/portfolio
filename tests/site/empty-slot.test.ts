import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { BeforeAfter } from "../../components/blocks/BeforeAfter";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { Embed } from "../../components/blocks/Embed";
import { EmptySlot, shapeOf } from "../../components/blocks/EmptySlot";
import { Image } from "../../components/blocks/Image";
import { Video } from "../../components/blocks/Video";
import { NEW_BLOCKS } from "../../lib/puck/new-blocks";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(node);
const slot = (name: string, shape: string, more = "") => `<div class="empty-slot"${more} data-shape="" style="--shape:${shape}"><span>${name}`;
const WIDE = String(16 / 9);
const filled = { src: "/samples/a.png", alt: "Alt", width: 1200, height: 800 };

// Each block as the picker adds it.
const image = (props: object = {}) => render(createElement(Image, { id: "i", ...NEW_BLOCKS.Image, ...props }));
const video = (props: object = {}) => render(createElement(Video, { ...NEW_BLOCKS.Video, ...props }));
const compare = (props: object = {}) => render(createElement(BeforeAfter, { id: "b", ...NEW_BLOCKS.BeforeAfter, ...props }));
const embed = (props: object = {}) => render(createElement(Embed, { src: "", title: "", aspect: NEW_BLOCKS.Embed.aspect, ...props }));

describe("empty slot", () => {
  it("names each new media block in one box, and asks for no file, player or slider", () => {
    expect(image()).toContain(slot("Image", WIDE));
    expect(video()).toContain(slot("Video", WIDE, ' data-resize-height=""'));
    expect(compare()).toContain(slot("Before / after", WIDE, ' data-resize-height=""'));
    expect(embed()).toContain(`${slot("Embed", WIDE, ' data-resize-height=""')}<span>Paste a Figma or widget link in Settings</span></span></div>`);
    for (const html of [image(), video(), compare(), embed()]) {
      expect(html.match(/class="empty-slot"/g)).toHaveLength(1);
      expect(html).not.toMatch(/<img|<picture|<iframe|<input|<button|<a /);
    }
  });

  it("keeps each block's own root, so its columns and its caption or labels stay where they were", () => {
    const placement = { start: 3, span: 6 };
    const at = 'data-start="3" data-span="6"';
    expect(image({ placement, caption: "C" })).toMatch(new RegExp(`^<figure class="block-image block-image-inline" ${at}><div class="empty-slot".*</div><figcaption>C</figcaption></figure>$`));
    expect(video({ placement, caption: "C" })).toMatch(new RegExp(`^<figure class="video" ${at}><div class="empty-slot".*</div><figcaption>C</figcaption></figure>$`));
    expect(compare({ placement })).toMatch(new RegExp(`class="before-after" ${at}><div class="empty-slot".*</div><div class="ba-labels"><p>Before</p>`));
    expect(embed({ placement, caption: "C" })).toMatch(new RegExp(`^<figure class="embed" ${at}><div class="empty-slot".*</div><figcaption>C</figcaption></figure>$`));
  });

  it("takes the shape the block was given, else the picture's own, else 16 by 9", () => {
    expect(image({ shape: 0.75 })).toContain('style="--shape:0.75"');
    expect(video({ shape: 2 })).toContain('style="--shape:2"');
    expect(compare({ shape: 1.25 })).toContain('style="--shape:1.25"');
    expect(embed({ aspect: 0.6 })).toContain('style="--shape:0.6"');
    expect(image({ image: { src: "", alt: "", width: 1200, height: 800 } })).toContain('style="--shape:1.5"');
    // A 1 by 1 stand-in is no shape.
    expect(shapeOf({ width: 1, height: 1 })).toBeUndefined();
    expect(image({ image: { src: "", alt: "", width: 1, height: 1 } })).toContain(`style="--shape:${WIDE}"`);
    expect(render(createElement(EmptySlot, { kind: "Image" }))).toBe(`${slot("Image", WIDE)}</span></div>`);
  });

  it("marks the part a corner point resizes: an image only on the canvas, as its picture is", () => {
    expect(image()).not.toContain("data-resize-height");
    expect(image({ puck: { isEditing: true } })).toContain('<div class="empty-slot" data-resize-height=""');
    // A link waits for its picture: an empty image is never an anchor.
    expect(image({ link: "/work/x" })).not.toContain("<a");
  });

  it("is the slot until a video has its poster and a before and after has both pictures", () => {
    expect(video({ videoId: "1" })).toContain("empty-slot");
    expect(video({ poster: { src: "/samples/p.png", width: 1280, height: 720 } })).toContain("empty-slot");
    expect(video({ videoId: "1", poster: { src: "/samples/p.png", width: 1280, height: 720 } })).not.toContain("empty-slot");
    // One uploaded: the slot in that picture's shape.
    for (const half of ["before", "after"]) expect(compare({ [half]: filled })).toContain(slot("Before / after", "1.5", ' data-resize-height=""'));
    expect(compare({ before: filled, after: filled })).not.toContain("empty-slot");
    expect(image({ image: filled })).not.toContain("empty-slot");
    expect(embed({ src: "https://embed.figma.com/proto/abc" })).not.toContain("empty-slot");
  });

  it("is one box rule: the seam's tint under mono type, centered, in the block's shape, the same in both themes", () => {
    const rules = (css.match(/^[^{}\n]*\.empty-slot[^{}]*{[^}]*}/gm) ?? []).map((found) => found.replace(/\s+/g, " "));
    // The cover's two (below), then the box, and the room between the name and the hint under it.
    expect(rules.map((found) => found.slice(0, found.indexOf(" {"))).slice(2)).toEqual([".empty-slot span span", ".empty-slot[data-shape]"]);
    expect(rules[2]).toBe(".empty-slot span span { display: block; margin-top: 0.5rem; }");
    const rule = rules[3];
    expect(rule).toContain("display: grid; place-items: center;");
    expect(rule).toContain("aspect-ratio: var(--shape);");
    expect(rule).toContain("background: var(--color-seam);");
    expect(rule).toContain("font-family: var(--font-mono); font-size: var(--mono-size); text-align: center;");
    expect(rule).not.toMatch(/border|outline|opacity|cursor|pointer-events|transition/);
    // The embed's old dashed slot is gone, so there is one look.
    expect(css).not.toContain(".embed-box:not(:has(iframe, .btn))");
    expect(read("docs/direction.md")).toContain("the fill of a media block with nothing in it yet");
  });

  it("holds an empty cover's place edge to edge, with no img on the page and the cover's own img over it on the canvas", () => {
    const base = { title: "T", client: "C", role: "R", year: 2026, summary: null };
    const empty = { src: "", alt: "", width: 1, height: 1 };
    const page = render(createElement(CaseStudyHeader, { ...base, cover: empty }));
    expect(page).toContain(`${slot("Cover", WIDE)}</span></div></header>`);
    expect(page).not.toMatch(/<img|<picture/);
    // The canvas is the caller that passes the metric controls: the editor finds the cover as `.case-header > img`.
    const canvas = render(createElement(CaseStudyHeader, { ...base, cover: empty, removeMetric: () => null }));
    expect(canvas).toContain(`${slot("Cover", WIDE)}</span></div><img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="" width="1" height="1" data-shape="" style="--shape:${WIDE}"/>`);
    // A cover with a size but no file keeps that shape; a cover with a file has no slot and no shape on its img.
    expect(render(createElement(CaseStudyHeader, { ...base, cover: { ...empty, width: 1910, height: 955 } }))).toContain('style="--shape:2"');
    const filledCanvas = render(createElement(CaseStudyHeader, { ...base, cover: filled, removeMetric: () => null }));
    expect(filledCanvas).not.toMatch(/empty-slot|data-shape/);
    expect(render(createElement(CaseStudyHeader, { ...base, cover: filled }))).not.toContain("empty-slot");

    const squashed = css.replace(/\s+/g, " ");
    // The slot bleeds as the cover does, by the cover's own rule.
    expect(squashed).toContain(".case-header > img, .case-header > picture > img, .case-header > .empty-slot { width: 100vw; max-width: none; height: auto;");
    expect(squashed).toContain(".case-header > .empty-slot + img[data-shape] { aspect-ratio: var(--shape); margin-top: calc(-100vw / var(--shape)); }");
    for (const story of ["NoCover", "NoCoverOnCanvas"]) expect(read("stories/CaseStudyHeader.stories.tsx")).toContain(`export const ${story}: Story`);
  });

  it("has a story that shows all four", () => {
    const story = read("stories/EmptySlot.stories.tsx");
    for (const block of ["<ImageBlock ","<Video ", "<BeforeAfter ", "<Embed "]) expect(story).toContain(block);
    expect(story).toContain("caseStudyFrame");
  });
});
