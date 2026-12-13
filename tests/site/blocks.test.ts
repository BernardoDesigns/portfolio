import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

// Next's font loader only runs under Next's compiler. Here it returns the class the layout would carry.
vi.mock("next/font/local", () => ({ default: () => ({ variable: "archivo-italic" }) }));

import CaseStudyLayout from "../../app/(site)/work/[slug]/layout";
import { SlabHeading } from "../../components/SlabHeading";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { BeforeAfter } from "../../components/blocks/BeforeAfter";
import { Divider } from "../../components/blocks/Divider";
import { Gallery } from "../../components/blocks/Gallery";
import { Image } from "../../components/blocks/Image";
import { Metrics } from "../../components/blocks/Metrics";
import { Quote } from "../../components/blocks/Quote";
import { RichText } from "../../components/blocks/RichText";
import { SectionHeading } from "../../components/blocks/SectionHeading";
import { Spacer } from "../../components/blocks/Spacer";
import { LoopFigure, Video } from "../../components/blocks/Video";
import { findLiteralColors } from "./literal-colors";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
// Everything this build added to the stylesheet starts at this marker.
// The blocks section runs to the editor kit's marker, which the stylesheet carries after it.
const section = css.slice(css.indexOf("/* ==== Case study blocks"), css.indexOf("/* ==== Editor kit"));
const squash = (value: string) => value.replace(/\s+/g, " ");
// Every rule whose selector is exactly this one, joined, with the whitespace squashed.
const rule = (selector: string) =>
  squash(
    (section.match(new RegExp(`^${selector.replace(/[.[\]()+*|]/g, "\\$&")}\\s*{[^}]*}`, "gm")) ?? []).join("\n"),
  );

const img = { src: "/samples/a.png", alt: "Alt", width: 1200, height: 800 };
const poster = { src: "/samples/p.png", width: 1280, height: 720 };
const beforeAfter = { id: "b", before: img, after: img, labels: { before: "Before it", after: "After it" }, startPosition: 37.6 };
const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(node);
const doc = { type: "doc" as const, content: [{ type: "paragraph" as const, content: [{ type: "text" as const, text: "Hello" }] }] };

// One of each block and the header, with every optional field filled.
const blocks: [string, ReturnType<typeof createElement>][] = [
  ["SectionHeading", createElement(SectionHeading, { eyebrow: "E", title: "T", anchor: "t" })],
  ["RichText", createElement(RichText, { doc })],
  ["Image", createElement(Image, { id: "i", image: img, caption: "C", size: "wide" })],
  ["Gallery", createElement(Gallery, { id: "g", layout: "grid", columns: 3, images: [img, img, img] })],
  ["Quote", createElement(Quote, { id: "q", text: "A\nB", attribution: "X", role: "Y" })],
  ["Metrics", createElement(Metrics, { id: "m", items: [{ value: "3x", label: "L" }] })],
  ["Divider", createElement(Divider, { id: "d", size: "md" })],
  ["Spacer", createElement(Spacer, { id: "s", size: "lg" })],
  ["Header", createElement(CaseStudyHeader, { title: "T", client: "C", role: "R", year: 2025, summary: "S", cover: img })],
  ["Video", createElement(Video, { videoId: "1", mode: "player", poster, caption: "C" })],
  ["Video loop", createElement(LoopFigure, { videoId: "1", mode: "loop", poster, reduced: false, started: true, state: { playing: true, pausedByPerson: false } })],
  ["BeforeAfter", createElement(BeforeAfter, beforeAfter)],
];

describe("page frame", () => {
  it("renders one main around the children, and /work keeps its own single main", () => {
    expect(render(createElement(CaseStudyLayout, null, "x"))).toBe('<main class="case-study archivo-italic">x</main>');
    expect(read("app/(site)/work/page.tsx").match(/<main[ >]/g)).toHaveLength(1);
  });

  it("lays the article out as the 12 columns, one gap between rows, each block alone in its row", () => {
    const frame = rule(".case-study");
    expect(frame).toMatch(/--block-gap: clamp\(40px, 5vw, 72px\);/);
    expect(frame).toMatch(/--col: calc\(100% \/ var\(--seam-columns\)\);/);
    // The frame's width and side room are the shared rule's (tokens.test.ts), not this section's.
    expect(section).not.toMatch(/max-width: \d+px|padding-inline: clamp/);
    // One row rule for the article and the editor's drop zone (docs/specs/editor-canvas-grid.md): the zone takes the article's tracks.
    expect(rule(".case-study :is(article, [data-puck-dropzone])")).toMatch(/display: grid; row-gap: var\(--block-gap\); align-items: start;/);
    expect(rule(".case-study article")).toMatch(/grid-template-columns: repeat\(var\(--seam-columns\), minmax\(0, 1fr\)\);/);
    expect(rule(".case-study [data-puck-dropzone]")).toMatch(/grid-template-columns: subgrid;/);
    expect(rule(".case-study :is(article, [data-puck-dropzone]) > *")).toMatch(/grid-column: 1 \/ -1; min-width: 0;/);
  });

  it("keeps type on columns 2 to 9, a quote on 3 to 9 and a wide image on 1 to 10 from 700px, and everything on 1 to 12 under it", () => {
    const from700 = squash(section.match(/@media \(min-width: 700px\) {\n  :is\(article, \.editor-block\) > :is\(\.rich-text[\s\S]*?\n}\n/)?.[0] ?? "");
    // Only a block's root: the editor's own markup has a .rich-text inside the block's, which must not step in again.
    const root = ":is(article, .editor-block) > ";
    expect(from700).toContain(
      `${root}:is(.rich-text, .section-heading, .block-image-inline), .case-header > :not(img, dl) { margin-inline: var(--col) calc(var(--col) * 3); }`,
    );
    // The eyebrow, headline and summary keep 2 to 9. The cover and the metrics keep to themselves.
    expect(from700).not.toContain(".case-header h1");
    expect(from700).toContain(`${root}.quote { margin-inline: calc(var(--col) * 2) calc(var(--col) * 3); }`);
    expect(from700).toContain(`${root}.block-image-wide { margin-right: calc(var(--col) * 2); }`);
    expect(from700.match(/margin-(?:left|right|inline)/g)).toHaveLength(3);
    // No block is moved off the first column anywhere else, so under 700px all of them span 1 to 12.
    const elsewhere = squash(section).replace(from700, "").replace(/\.editor-[^{]*{[^}]*}/g, "");
    // The one other is the header cover's bleed to both window edges.
    expect(elsewhere.match(/margin-(?:left|right|inline):[^;]*;/g)).toEqual(["margin-inline: 0;", "margin-inline: calc(50% - 50vw);"]);
  });

  it("places a block that carries data-start and data-span on its own columns from 768px, and fills them", () => {
    const from768 = squash(section.match(/@media \(min-width: 768px\) {\n  \/\* Keyed on data-start[\s\S]*?\n}\n/)?.[0] ?? "");
    const parents = ".case-study :is(article, [data-puck-dropzone]) >";
    expect(from768).toContain(`${parents} [data-start] { margin-inline: 0; max-width: none; }`);
    for (let n = 1; n <= 12; n++) {
      expect(from768).toContain(`${parents} [data-start="${n}"] { grid-column-start: ${n}; }`);
      expect(from768).toContain(`${parents} [data-span="${n}"] { grid-column-end: span ${n}; }`);
    }
    // The attributes are on the block's root, only when it has a placement.
    const placement = { start: 3, span: 6 };
    const at = 'data-start="3" data-span="6"';
    expect(render(createElement(RichText, { doc, placement }))).toContain(`<div class="rich-text" ${at}>`);
    expect(render(createElement(Image, { id: "i", image: img, size: "wide", placement }))).toContain(`<figure class="block-image block-image-wide" ${at}>`);
    expect(render(createElement(Video, { videoId: "1", mode: "player", poster, placement }))).toContain(`<figure class="video" ${at}>`);
    expect(render(createElement(LoopFigure, { videoId: "1", mode: "loop", poster, placement, reduced: true, started: false, state: { playing: false, pausedByPerson: false } }))).toContain(
      `<figure class="video" ${at}>`,
    );
    for (const [name, node] of blocks) expect(render(node), name).not.toMatch(/data-(?:start|span)/);
  });

  it("lets the other five content blocks take a placement, written on their root the same way and only when given", () => {
    const placement = { start: 4, span: 5 };
    const at = 'data-start="4" data-span="5"';
    expect(render(createElement(SectionHeading, { title: "T", placement }))).toContain(`<div class="section-heading" ${at}>`);
    expect(render(createElement(SectionHeading, { title: "T", anchor: "t", placement }))).toContain(`<div id="t" class="section-heading" ${at}>`);
    expect(render(createElement(Quote, { id: "q", text: "A", placement }))).toContain(`<figure class="quote" ${at}>`);
    expect(render(createElement(Metrics, { id: "m", items: [{ value: "3x", label: "L" }], placement }))).toContain(`<dl class="metrics" ${at}>`);
    expect(render(createElement(Gallery, { id: "g", layout: "grid", columns: 3, images: [img], placement }))).toContain(`<ul class="gallery gallery-3" ${at} data-per-row="1">`);
    expect(render(createElement(Gallery, { id: "g", layout: "grid", columns: 3, images: [img] }))).not.toMatch(/data-(?:start|span|per-row)/);
    expect(render(createElement(BeforeAfter, { ...beforeAfter, placement }))).toContain(`class="before-after" ${at}>`);
    // Divider and Spacer take no placement.
    expect(render(createElement(Divider, { id: "d", size: "md", placement } as never))).not.toMatch(/data-(?:start|span)/);
    expect(render(createElement(Spacer, { id: "s", size: "lg", placement } as never))).not.toMatch(/data-(?:start|span)/);
  });

  it("places those five by the shared rules, which key on the attribute and name no block, so a block with none keeps its columns", () => {
    // The placed rule matches a root by data-start alone, and is more specific than the side margins' rule (three parts against two),
    // so a placed heading, quote, metrics, gallery or before and after gives up its margins and an unplaced one keeps them.
    const placed = ".case-study :is(article, [data-puck-dropzone]) > [data-start]";
    expect(section).toContain(`${placed} {`);
    // Besides it, the rules keyed on data-start alone are the placed Metrics' (below) and the touching text blocks' padding (4b).
    expect(section.match(/\[data-start\]/g)).toHaveLength(3);
    // A placed Metrics wraps its figures onto more rows as it narrows, from 768px, in cells sized by the type; unplaced keeps 2 and 4 a row.
    expect(section).toMatch(
      /@media \(min-width: 768px\) {\s*\.metrics\[data-start\] {\s*grid-template-columns: repeat\(auto-fit, minmax\(min\(100%, calc\(var\(--type-index\) \* 3\.2\)\), 1fr\)\);\s*}\s*}/,
    );
    expect(section.match(/\.metrics\[data-start\]/g)).toHaveLength(1);
  });

  it("gives a placed gallery images at least 2 columns wide: half its span, at most 4 and at most its own count", () => {
    const perRow = (span: number, count: number) =>
      render(createElement(Gallery, { id: "g", layout: "grid", columns: 4, images: Array(count).fill(img), placement: { start: 1, span } })).match(/data-per-row="(\d)"/)?.[1];
    expect([12, 8, 6, 4, 3, 2, 1].map((span) => perRow(span, 8))).toEqual(["4", "4", "3", "2", "1", "1", "1"]);
    expect([perRow(12, 3), perRow(12, 2), perRow(12, 1)]).toEqual(["3", "2", "1"]);
    // The stylesheet sets the columns and the edges from the attribute, from 768px, over the class rules.
    for (const n of [1, 2, 3, 4]) expect(section).toContain(`.case-study .gallery[data-per-row="${n}"] { --gallery-cols: ${n}; }`);
    // Every image in a placed gallery keeps the width of its column-mates: the short last row's last image gets no extra width.
    expect(section).not.toContain(".case-study .gallery[data-per-row] li:last-child");
  });

  it("pads only a text block, only on its right, only when another placed block follows it in its row, from 768px", () => {
    const rule = squash(section.match(/@media \(min-width: 768px\) {\n  \.case-study :is\(\[data-start="1"\]\[data-span="1"\]\):has[\s\S]*?\n}\n/)?.[0] ?? "");
    // One touching start per column 2 to 12, each listing the pairs that end the column before it (66 in all), on the first block of the pair only.
    expect(rule.match(/:has\(\+ \[data-start="\d+"\]\)/g)).toHaveLength(11);
    expect(rule).not.toMatch(/\) \+ \[data-start/);
    expect(rule).not.toContain("--touch-left");
    expect(rule.match(/\[data-start="\d+"\]\[data-span="\d+"\]/g)).toHaveLength(66);
    expect(rule).toContain('[data-start="5"][data-span="3"], [data-start="6"][data-span="2"], [data-start="7"][data-span="1"]):has(+ [data-start="8"])');
    expect(rule).toContain("--touch-right: var(--block-gap);");
    // Only the four text blocks are padded, the placed element or the editor's wrapper that holds one: never images, video, gallery or before/after.
    const pad = rule.match(/> :is\(([^{]*)\)\[data-start\] {\s*padding-right: var\(--touch-right, 0\);/)?.[1] ?? "";
    expect(pad).toContain(".rich-text, .section-heading, .quote, .metrics");
    expect(pad).not.toMatch(/gallery|block-image|video|before-after/);
  });
});

describe("image and gallery", () => {
  it("picks a class from the size, which sets the whole seam columns the figure keeps", () => {
    for (const size of ["inline", "wide", "full"] as const) {
      expect(render(createElement(Image, { id: "i", image: img, size }))).toContain(`class="block-image block-image-${size}"`);
    }
    // The columns are set with the other blocks' (page frame, above): no size carries a width of its own.
    expect(section).not.toMatch(/\.block-image-(?:inline|wide|full)\s*{[^}]*max-width/);
  });

  it("scales images to their column with no crop, filter, blend, tint or opacity, bar the one centered crop of the after image", () => {
    expect(rule(".block-image img,\n.gallery img")).toMatch(/width: 100%; height: auto;/);
    const crop = /object-fit: cover; object-position: center;/g;
    expect(rule(".ba-box > img + img").match(crop)).toHaveLength(1);
    expect(squash(section).replace(crop, "")).not.toMatch(/object-fit|object-position|filter|blend|opacity|mask|aspect-ratio/);
    const html = render(createElement(Image, { id: "i", image: img, size: "full" }));
    expect(html).toContain('width="1200" height="800" loading="lazy" decoding="async"');
  });

  it("wraps the image alone in one plain anchor, with the caption outside it", () => {
    const html = render(createElement(Image, { id: "i", image: img, caption: "C", size: "wide", link: "/work/x" }));
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toMatch(/<a href="\/work\/x"><img [^>]*\/><\/a><figcaption>C<\/figcaption>/);
    expect(html).not.toMatch(/<a [^>]*(?:onclick|style)/i);
  });

  it("names the link by the alt, or with no alt by the caption, or by where it goes", () => {
    const bare = { ...img, alt: "" };
    const name = (props: object) => render(createElement(Image, { id: "i", size: "wide", image: bare, ...props })).match(/<a [^>]*aria-label="([^"]*)"/)?.[1];
    expect(render(createElement(Image, { id: "i", image: img, caption: "C", size: "wide", link: "/work/x" }))).not.toContain("aria-label");
    expect(name({ caption: "The caption", link: "/work/x" })).toBe("The caption");
    expect(name({ link: "https://example.com/a/b?c=1" })).toBe("Open example.com");
    expect(name({ link: "/work/x" })).toBe("Open /work/x");
    expect(name({ link: "mailto:hi@example.com" })).toBe("Open hi@example.com");
    expect(render(createElement(Image, { id: "i", image: bare, size: "wide", link: "/work/x" }))).toContain('alt=""');
  });

  it("opens a site path and a mailto: in this tab, and an http or https address in a new one", () => {
    for (const link of ["/work/x#top", "mailto:hi@example.com"]) {
      const html = render(createElement(Image, { id: "i", image: img, size: "wide", link }));
      expect(html).not.toMatch(/target=|rel=/);
    }
    for (const link of ["http://example.com/a", "https://example.com/a"]) {
      const html = render(createElement(Image, { id: "i", image: img, size: "wide", link }));
      expect(html).toContain(`<a href="${link}" target="_blank" rel="noreferrer">`);
    }
  });

  it("draws no anchor on the editor canvas, and today's figure with no link or an empty one", () => {
    const plain = render(createElement(Image, { id: "i", image: img, caption: "C", size: "wide" }));
    const canvas = render(createElement(Image, { id: "i", image: img, caption: "C", size: "wide", link: "/work/x", puck: { isEditing: true } }));
    expect(canvas).toBe(plain);
    expect(render(createElement(Image, { id: "i", image: img, caption: "C", size: "wide", link: "" }))).toBe(plain);
    expect(plain).not.toContain("<a");
  });

  it("sizes the anchor to the image, outlines it under the pointer and keeps the ring's offset on focus", () => {
    expect(rule(".block-image a")).toMatch(/display: block;/);
    const hover = rule(".block-image a:hover:not(:focus-visible)");
    expect(hover).toMatch(/outline: var\(--rule-outline\) solid var\(--fg\); outline-offset: 0;/);
    expect(hover).not.toMatch(/transition|border/);
  });

  it("lays a gallery out in 2, 3 or 4 columns by class, and in 2 below 600px", () => {
    for (const columns of [2, 3, 4] as const) {
      expect(render(createElement(Gallery, { id: "g", layout: "grid", columns, images: [img] }))).toContain(`class="gallery gallery-${columns}"`);
    }
    expect(rule(".gallery")).toMatch(/--gallery-gap: clamp\(12px, 1\.5vw, 24px\); --gallery-cols: 2;/);
    expect(rule(".gallery")).toMatch(/grid-template-columns: repeat\(var\(--gallery-cols\), minmax\(0, 1fr\)\); row-gap: var\(--gallery-gap\); align-items: start;/);
    expect(section).toMatch(/@media \(min-width: 600px\) {\s*\.gallery\.gallery-3 {\s*--gallery-cols: 3;\s*}\s*\.gallery\.gallery-4 {\s*--gallery-cols: 4;/);
  });

  it("takes half the gap off every inner edge, so each gap is centered on a seam and the row ends stay on seams", () => {
    expect(rule(".gallery li")).toMatch(/padding-inline: calc\(var\(--gallery-gap\) \/ 2\);/);
    expect(rule(".gallery li:nth-child(2n + 1)")).toMatch(/padding-left: 0;/);
    expect(rule(".gallery li:nth-child(2n),\n.gallery li:last-child")).toMatch(/padding-right: 0;/);
    // From 600px, 3 and 4 columns take the first and last cell of each row of their own count.
    expect(section).toMatch(/\.gallery\.gallery-3 li:nth-child\(3n \+ 1\),\s*\.gallery\.gallery-4 li:nth-child\(4n \+ 1\) {\s*padding-left: 0;/);
    // The last image has no gap beside it, so it is on a seam too, in a short last row and alone.
    expect(section).toMatch(
      /\.gallery\.gallery-3 li:nth-child\(3n\),\s*\.gallery\.gallery-4 li:nth-child\(4n\),\s*\.gallery\.gallery-3 li:last-child,\s*\.gallery\.gallery-4 li:last-child {\s*padding-right: 0;/,
    );
  });
});

describe("quote, metrics, divider, spacer", () => {
  it("keeps typed line breaks, and adds no quotation marks or other glyphs", () => {
    expect(render(createElement(Quote, { id: "q", text: "A\nB" }))).toContain("<p>A\nB</p>");
    expect(rule(".quote blockquote p")).toMatch(/white-space: pre-line;/);
    const contents = section.match(/content:\s*[^;]+;/g)?.map((c) => c.replace(/\s+/g, " "));
    expect(new Set(contents)).toEqual(new Set(['content: "";', "content: counter(item);"]));
    expect(section).not.toMatch(/quotes:/);
  });

  it("sets 4 metrics a row from 600px and 2 below, value in Anton at the index size over a mono label", () => {
    expect(rule(".metrics")).toMatch(/repeat\(2, minmax\(0, 1fr\)\)/);
    expect(section).toMatch(/@media \(min-width: 600px\) {\s*\.metrics {\s*grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
    expect(rule(".metrics dd")).toMatch(/order: -1; font-family: var\(--font-display\); font-size: var\(--type-index\); line-height: var\(--leading-row\);/);
    expect(rule(".metrics dt")).toMatch(/font-family: var\(--font-mono\); font-size: var\(--mono-size\);/);
  });

  it("sets Divider and Spacer sizes by class, the divider room in place of the block gap", () => {
    expect(render(createElement(Divider, { id: "d", size: "sm" }))).toBe('<hr class="divider divider-sm"/>');
    expect(render(createElement(Spacer, { id: "s", size: "lg" }))).toBe('<div aria-hidden="true" class="spacer spacer-lg"></div>');
    expect(rule(".divider")).toMatch(/border-top: var\(--rule-slab\) solid var\(--fg\);/);
    for (const [size, px] of [["sm", 24], ["md", 48], ["lg", 96]] as const) {
      expect(rule(`.divider-${size}`)).toMatch(new RegExp(`margin-block: calc\\(${px}px - var\\(--block-gap\\)\\);`));
      expect(rule(`.spacer-${size}`)).toMatch(new RegExp(`height: ${px}px;`));
    }
  });
});

describe("video, before and after, quote values and the /work separator", () => {
  const compare = (props: Partial<typeof beforeAfter>) => render(createElement(BeforeAfter, { ...beforeAfter, ...props }));

  it("opens a before and after at its start, a whole percent picked by a class, with no style attribute", () => {
    const out = compare({});
    expect(out).toContain('role="group" aria-label="Before and after comparison"');
    expect(out).toContain('class="ba-box ba-p38"');
    expect(out).toContain('value="38"');
    expect(out).not.toMatch(/ style=/);
    for (let n = 0; n <= 100; n++) expect(rule(`.ba-p${n}`)).toBe(`.ba-p${n} { --ba-pos: ${n}; }`);
  });

  it("names the slider and speaks its value, with the two ends in words", () => {
    expect(compare({})).toMatch(/aria-label="Before and after"[^>]*aria-valuetext="Before 38 percent, after 62 percent"/);
    expect(compare({ startPosition: 0 })).toContain('aria-valuetext="After only"');
    expect(compare({ startPosition: 100 })).toContain('aria-valuetext="Before only"');
  });

  it("puts the labels under the box, the after label alone on the box's middle seam, and none when both are empty", () => {
    expect(compare({})).toContain('<div class="ba-labels"><p>Before it</p><p class="ba-label-after">After it</p></div>');
    expect(compare({ labels: { before: "", after: "After it" } })).toContain('<div class="ba-labels"><p class="ba-label-after">After it</p></div>');
    expect(compare({ labels: { before: "", after: "" } })).not.toContain("ba-labels");
    expect(rule(".ba-label-after")).toMatch(/grid-column: 2;/);
  });

  it("keeps the player's poster mounted under it, and the button's hit area the whole box on the facade only", () => {
    const facade = render(createElement(Video, { videoId: "1", mode: "player", poster }));
    expect(facade).toMatch(/class="video-box video-facade"><img [^>]*\/><button type="button" class="btn">/);
    const loop = render(createElement(LoopFigure, { videoId: "1", mode: "loop", poster, reduced: false, started: true, state: { playing: true, pausedByPerson: false } }));
    expect(loop).toMatch(/class="video-box"><img [^>]*\/><iframe [^>]*><\/iframe><button/);
    expect(rule(".video-facade .btn::after")).toMatch(/inset: 0;/);
    expect(section.match(/\.btn::after/g)).toHaveLength(1);
  });

  it("insets the button from the box's left and bottom edges by the gallery gap, on a ground fill", () => {
    expect(rule(".video-box")).toMatch(/--video-inset: clamp\(12px, 1\.5vw, 24px\);/);
    expect(rule(".video-box .btn")).toMatch(/margin: 0 0 var\(--video-inset\) var\(--video-inset\); background: var\(--ground\);/);
  });

  it("draws the handle as a 2px line with a 1px ground line each side and a 44px grip that trades colors under pointer or focus", () => {
    expect(rule(".ba-line")).toMatch(/width: 4px; background: var\(--fg\); border-inline: var\(--rule-divider\) solid var\(--ground\);/);
    expect(rule(".ba-grip")).toMatch(/width: 44px; height: 44px; background: var\(--ground\); color: var\(--fg\); border: var\(--rule-divider\) solid var\(--fg\);/);
    expect(rule(".ba-box input:is(:hover, :focus) ~ .ba-handle .ba-grip")).toMatch(/background: var\(--fg\); color: var\(--ground\);/);
    expect(rule(".ba-box input:focus-visible ~ .ba-handle .ba-grip")).toMatch(/outline: var\(--rule-outline\) solid var\(--fg\);/);
  });

  it("shows grab at rest and grabbing while held, and lets a vertical swipe scroll", () => {
    expect(rule(".ba-box input")).toMatch(/cursor: grab; touch-action: pan-y;/);
    expect(rule(".ba-box input:active")).toMatch(/cursor: grabbing;/);
  });

  it("takes an element for a quote's attribution or role, as given, and counts it as present", () => {
    const quote = (props: Record<string, unknown>) => render(createElement(Quote as ComponentType<Record<string, unknown>>, { id: "q", text: "T", ...props }));
    const el = (name: string) => createElement("b", null, name);
    expect(quote({ attribution: el("Ana"), role: el("Lead") })).toContain("<figcaption><b>Ana</b>, <b>Lead</b></figcaption>");
    expect(quote({ attribution: "  ", role: el("Lead") })).toContain("<figcaption><b>Lead</b></figcaption>");
    expect(quote({ attribution: el("Ana"), role: "Lead" })).toContain("<figcaption><b>Ana</b>, Lead</figcaption>");
    expect(quote({ attribution: "Ana", role: "Lead" })).toContain("<figcaption>Ana, Lead</figcaption>");
  });

  it("puts a slash and one space before the /work year by CSS only, with empty alternative text", () => {
    expect(css).toMatch(/main > ol > li > a > span:not\(\[class\]\)::before {\s*content: "\/ " \/ "";\s*}/);
    expect(read("app/(site)/work/page.tsx")).toContain("{props.title} <span>{props.year}</span>");
  });

  it("adds the loop and divider lines and the three palette places to the direction", () => {
    const direction = read("docs/direction.md");
    expect(direction).toContain("A loop video plays only while at least half of it is in view and after the visitor's first scroll, pointer or key input");
    expect(direction).toContain("A before and after divider follows the pointer with no easing, and steps on a key with no travel.");
    expect(direction).toContain("the before and after handle's line and its grip's outline");
    expect(direction).toContain("the video button's fill, the before and after grip, and the 1px lines beside the handle's line");
  });
});

describe("reading text and headings", () => {
  it("sets running text at clamp(16px, 0.5vw + 14px, 22px), flush left, in Archivo 400", () => {
    expect(css).toMatch(/--type-reading: clamp\(16px, 0\.5vw \+ 14px, 22px\);/);
    expect(css).toMatch(/--type-quote: clamp\(18px, 0\.5vw \+ 16px, 22px\);/);
    expect(rule(":is(.rich-text, .case-header) :is(p, li)")).toMatch(/font-family: var\(--font-sans\); font-size: var\(--type-reading\); font-weight: 400;/);
    expect(rule(".quote blockquote p,\n:is(.rich-text, .case-header) > blockquote p")).toMatch(/font-size: var\(--type-quote\); font-weight: 600;/);
  });

  it("keeps a line of reading text to 30 type sizes inside its columns, and steps a quote in the text in one column", () => {
    // Text is never wider than 30 type sizes, which is about 75 characters of Archivo. Images keep the seams.
    expect(rule(".rich-text > :is(p, ul, ol, blockquote),\n.case-header > :is(p, ul, ol, blockquote)")).toMatch(/max-width: calc\(var\(--type-reading\) \* 30\);/);
    expect(rule(".quote blockquote p,\n:is(.rich-text, .case-header) > blockquote p")).toMatch(/max-width: calc\(var\(--type-quote\) \* 30\);/);
    expect(section).not.toMatch(/--reading-|--wide-cols/);
    // One column: an eighth of a text block's 8 columns, a twelfth of the header's 12.
    expect(section).toMatch(/@media \(min-width: 700px\) {\s*\.rich-text > blockquote {\s*padding-left: calc\(100% \/ 8\);\s*}\s*\.case-header > blockquote {\s*padding-left: var\(--col\);/);
  });

  it("sets strong to 600 and em to a real italic at the weight around it, links underlined 1px and 2px on hover, code never under 16px", () => {
    const text = ":is(.rich-text, .case-header)";
    expect(rule(`${text} strong`)).toMatch(/font-weight: 600;/);
    // em sets the italic file and the style and no weight, so it takes 400 in body copy and 600 in a blockquote or a strong.
    expect(rule(`${text} em`)).toMatch(/font-family: var\(--font-archivo-italic\); font-style: italic;/);
    expect(rule(`${text} em`)).not.toMatch(/font-weight/);
    expect(rule(`${text} strong`)).not.toMatch(/font-style/);
    // The italic is the Archivo Italic file, set by the case study frame, and no browser may slant an upright one.
    expect(css).toMatch(/\nhtml {[^}]*font-synthesis-style: none;/);
    expect(rule(`${text} a`)).toMatch(/color: var\(--fg\); text-decoration: underline; text-decoration-thickness: 1px;/);
    expect(rule(`${text} a:hover`)).toMatch(/text-decoration-thickness: 2px;/);
    // List numbers are mono at 16px, inside the direction's 12 to 16px limit, and share a baseline with the item's text.
    expect(rule(`${text} ol > li::before`)).toMatch(/font-family: var\(--font-mono\); font-size: var\(--type-mono-max\);/);
    expect(rule(`${text} ol > li`)).toMatch(/display: grid; grid-template-columns: 1\.5em minmax\(0, 1fr\); align-items: baseline;/);
    expect(section).not.toMatch(/top: calc\(var\(--type-reading\)/);
    // Every slab heading is 0.9, in SlabHeading and in text.
    expect(rule(`${text} :is(h2, h3)`)).toMatch(/line-height: var\(--leading-statement\);/);
    // The fill behind the headline is gone, so selected title text looks as it does everywhere else.
    expect(css).not.toContain(".case-header h1::selection");
    expect(rule(`${text} code`)).toMatch(/font-family: var\(--font-mono\); font-size: max\(0\.9em, var\(--type-body-min\)\);/);
  });

  it("sets h2 as a section title, h3 as Anton at 36px under a slab, h4 as mono 700 with no slab", () => {
    const text = ":is(.rich-text, .case-header)";
    expect(rule(`${text} :is(h2, h3)`)).toMatch(/border-top: var\(--rule-slab\) solid var\(--fg\); font-family: var\(--font-display\);/);
    expect(rule(`${text} h2`)).toMatch(/font-size: var\(--type-section\);/);
    expect(rule(`${text} h3`)).toMatch(/font-size: var\(--type-heading-min\);/);
    expect(rule(`${text} h4`)).toMatch(/font-family: var\(--font-mono\); font-size: var\(--type-mono-max\); font-weight: 700;/);
    expect(rule(`${text} h4`)).not.toMatch(/border/);
  });

  it("draws the section title through SlabHeading, with the eyebrow before it and nothing when it is absent", () => {
    expect(render(createElement(SectionHeading, { eyebrow: "E", title: "T", anchor: "t" }))).toBe(
      '<div id="t" class="section-heading"><p>E</p><h2 class="slab slab-heading slab-heading-section">T</h2></div>',
    );
    expect(render(createElement(SectionHeading, { title: "T" }))).toBe(
      '<div class="section-heading"><h2 class="slab slab-heading slab-heading-section">T</h2></div>',
    );
  });

  it("leaves SlabHeading's default render as it was, and the section size is a class", () => {
    const heading = (props: Record<string, unknown>) => render(createElement(SlabHeading as ComponentType<Record<string, unknown>>, props, "T"));
    expect(heading({})).toBe('<h2 class="slab slab-heading">T</h2>');
    expect(heading({ as: "h1", size: "var(--type-mast-min)" })).toBe('<h1 class="slab slab-heading" style="--slab-heading-size:var(--type-mast-min)">T</h1>');
    expect(heading({ variant: "section" })).toBe('<h2 class="slab slab-heading slab-heading-section">T</h2>');
    expect(css).toMatch(/--type-section: clamp\(36px, 5vw, 64px\);/);
    expect(rule(".slab-heading-section")).toMatch(/--slab-heading-size: var\(--type-section\);/);
  });

  it("sets the headline straight on the ground, in Anton at --type-headline on the statement leading, with no fill", () => {
    expect(css).toMatch(/--type-headline: clamp\(64px, 11\.7vw, 150px\);/);
    const h1 = rule(".case-header h1");
    expect(h1).toMatch(/font-family: var\(--font-display\); font-size: var\(--type-headline\); line-height: var\(--leading-statement\); text-transform: uppercase; overflow-wrap: anywhere;/);
    expect(h1).not.toMatch(/background|color:|padding/);
  });

  it("spaces the header by top margins: the headline's, whatever follows it as the summary, and the summary's own nodes", () => {
    expect(rule(".case-header > h1")).toMatch(/margin-top: clamp\(0\.875rem, 1\.4vw, 1\.125rem\);/);
    expect(rule(".case-header > h1 + :not(img, dl)")).toMatch(/margin-top: clamp\(1\.125rem, 2\.2vw, 1\.75rem\);/);
    expect(rule(".case-header > h1 ~ :not(img, dl) + :not(img, dl)")).toMatch(/margin-top: 1\.25rem;/);
    expect(rule(".case-header > dl")).toMatch(/margin-top: clamp\(1\.75rem, 3\.1vw, 2\.5rem\);/);
    expect(rule(".case-header")).not.toMatch(/gap/);
  });

  it("sets the eyebrow in mono at 0.06em, and the cover to the window edges with its own aspect ratio", () => {
    expect(rule(".case-eyebrow")).toMatch(/font-family: var\(--font-mono\); font-size: var\(--mono-size\); letter-spacing: 0\.06em; text-transform: uppercase;/);
    expect(rule(".case-header > img")).toMatch(/width: 100vw; max-width: none; height: auto; margin-top: clamp\(2rem, 4\.4vw, 3\.5rem\); margin-inline: calc\(50% - 50vw\);/);
  });

  it("hangs the metrics under one 6px rule in --fg, 3 up from 768px, and gives no item a rule of its own", () => {
    expect(rule(".case-header > dl")).toMatch(/border-top: var\(--rule-slab\) solid var\(--fg\);/);
    expect(section).toMatch(/@media \(min-width: 768px\) {\s*\.case-header > dl {\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(rule(".case-header > dl > div")).not.toMatch(/border/);
    expect(rule(".case-header > dl dd")).toMatch(/order: -1; font-family: var\(--font-display\); font-size: var\(--type-index\); line-height: var\(--leading-row\); text-transform: uppercase;/);
    expect(rule(".case-header > dl dt")).toMatch(/font-family: var\(--font-mono\); font-size: var\(--mono-size\); letter-spacing: 0\.04em; text-transform: uppercase;/);
  });

  it("draws the header in order, with up to 3 metrics under the cover and nothing for none", () => {
    const base = { title: "T", client: "C", role: "R", year: 2016, summary: null, cover: { src: "/c.png", alt: "", width: 1910, height: 1064 } };
    const html = render(createElement(CaseStudyHeader, { ...base, metrics: [1, 2, 3, 4].map((n) => ({ value: `v${n}`, label: `l${n}` })) }));
    expect(html.indexOf("case-eyebrow")).toBeLessThan(html.indexOf("<h1>"));
    expect(html.indexOf("<h1>")).toBeLessThan(html.indexOf("<img"));
    expect(html.indexOf("<img")).toBeLessThan(html.indexOf("<dl>"));
    expect(html.match(/<dt>/g)).toHaveLength(3);
    expect(html).toContain("<dt>l1</dt><dd>v1</dd>");
    expect(html).toContain('<span aria-hidden="true">·</span>');
    for (const metrics of [undefined, []]) expect(render(createElement(CaseStudyHeader, { ...base, metrics }))).not.toContain("<dl");
  });
});

describe("both themes, markup and direction", () => {
  it("takes every color from --fg, --ground or the seam token, and no literal color", () => {
    expect(findLiteralColors(section, true)).toEqual([]);
    const colored = section.match(/(?:color|background|border[\w-]*|outline|fill|stroke)\s*:[^;]+;/g) ?? [];
    const tokens = new Set(colored.flatMap((decl) => [...decl.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1])));
    expect([...tokens].filter((t) => !["fg", "ground", "color-seam", "rule-slab", "rule-outline", "rule-divider"].includes(t))).toEqual([]);
  });

  it("renders no style attribute in a block, the header or the layout", () => {
    for (const [name, node] of blocks) expect(render(node), name).not.toMatch(/ style=/);
    expect(render(createElement(CaseStudyLayout, null, "x"))).not.toMatch(/ style=/);
    // The slider's runtime custom property is set through the DOM (style.setProperty), never as a style attribute.
    const files = readdirSync(path.join(root, "components/blocks")).filter((f) => f.endsWith(".tsx"));
    for (const file of files) expect(read(`components/blocks/${file}`), file).not.toMatch(/\bstyle=/);
    expect(read("app/(site)/work/[slug]/layout.tsx")).not.toMatch(/\bstyle=/);
  });

  it("declares no transition or animation for any of these rules", () => {
    expect(section).not.toMatch(/transition|animation|@keyframes/);
  });

  it("adds the two type jobs and the gallery clause to the direction", () => {
    const direction = read("docs/direction.md");
    expect(direction).toMatch(/Anton \| job: [^|]*metric values/);
    expect(direction).toMatch(/JetBrains Mono \| job: [^|]*a fourth-level heading/);
    expect(direction).toContain("except the inner edges of gallery images, which sit half a gap off the seam that runs through the gap");
  });
});

describe("stories", () => {
  it("has a story for each block and the header, and one case study in the layout's own frame", () => {
    for (const file of ["SectionHeading", "RichText", "Image", "Gallery", "Quote", "Metrics", "DividerSpacer", "CaseStudyHeader", "Video", "BeforeAfter"]) {
      expect(read(`stories/${file}.stories.tsx`)).toContain("caseStudyFrame");
    }
    const frame = "className={`case-study ${archivoItalic.variable}`}";
    for (const file of ["stories/frame.tsx", "stories/CaseStudy.stories.tsx", "app/(site)/work/[slug]/layout.tsx"]) expect(read(file)).toContain(frame);
    // The two story frames draw the seam layer the site layout draws on the public page.
    for (const file of ["stories/frame.tsx", "stories/CaseStudy.stories.tsx"]) expect(read(file)).toContain("<Seams />");
    expect(read("stories/SlabHeading.stories.tsx")).toContain('variant: "section"');
  });

  it("measures the reading line and the seams in the browser", () => {
    const story = read("stories/CaseStudy.stories.tsx");
    expect(story).toContain("expectReadingLines(canvasElement)");
    expect(story).toContain("expectImagesOnSeams(");
  });
});
