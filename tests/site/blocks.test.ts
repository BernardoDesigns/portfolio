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
import { Embed } from "../../components/blocks/Embed";
import { Image } from "../../components/blocks/Image";
import { RichText } from "../../components/blocks/RichText";
import { sizesFor, zoomOf } from "../../components/blocks/Picture";
import { SectionHeading } from "../../components/blocks/SectionHeading";
import { Spacer } from "../../components/blocks/Spacer";
import { LoopFigure, Video } from "../../components/blocks/Video";
import { pageTall } from "../../lib/content/pages";
import { WIDGET_HEIGHT, widgetOf } from "../../lib/content/widgets";
import { findLiteralColors } from "./literal-colors";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");
// Everything this build added to the stylesheet starts at this marker.
// The blocks section runs to the slide show, the one block with rules of its own (it moves), which the stylesheet carries after it.
const section = css.slice(css.indexOf("/* ==== Case study blocks"), css.indexOf("/* ==== Slide show"));
const squash = (value: string) => value.replace(/\s+/g, " ");
// Every rule whose selector is exactly this one, joined, with the whitespace squashed.
const rule = (selector: string) =>
  squash(
    (section.match(new RegExp(`^${selector.replace(/[.[\]()+*|]/g, "\\$&")}\\s*{[^}]*}`, "gm")) ?? []).join("\n"),
  );

const img = { src: "/samples/a.png", alt: "Alt", width: 1200, height: 800 };
const poster = { src: "/samples/p.png", width: 1280, height: 720 };
const beforeAfter = { id: "b", before: img, after: img, labels: { before: "Before it", after: "After it" }, startPosition: 37.6 };
const embed = { src: "https://embed.figma.com/proto/abc?scaling=contain", title: "Flow", aspect: 1.5, caption: "C" };
const render = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(node);
// The case study shell around a stand-in page, as Next renders it for one slug (the layout is async: it awaits params).
const layout = async (slug = "humblebundle") => render(await CaseStudyLayout({ children: "x", params: Promise.resolve({ slug }) }));
const doc = { type: "doc" as const, content: [{ type: "paragraph" as const, content: [{ type: "text" as const, text: "Hello" }] }] };

// One of each block and the header, with every optional field filled.
const blocks: [string, ReturnType<typeof createElement>][] = [
  ["SectionHeading", createElement(SectionHeading, { eyebrow: "E", title: "T", anchor: "t" })],
  ["RichText", createElement(RichText, { doc })],
  ["Image", createElement(Image, { id: "i", image: img, caption: "C", size: "wide" })],
  ["Divider", createElement(Divider, { space: 48 })],
  ["Spacer", createElement(Spacer, { height: 96 })],
  ["Header", createElement(CaseStudyHeader, { title: "T", client: "C", role: "R", summary: "S" })],
  ["Video", createElement(Video, { videoId: "1", mode: "player", poster, caption: "C" })],
  ["Video loop", createElement(LoopFigure, { videoId: "1", mode: "loop", poster, reduced: false, started: true, state: { playing: true, pausedByPerson: false } })],
  ["BeforeAfter", createElement(BeforeAfter, beforeAfter)],
  ["Embed", createElement(Embed, embed)],
];

describe("page frame", () => {
  it("renders one main around the children, between the site bar and the footer, and /work keeps its own single main", async () => {
    const html = await layout();
    // The study, then Previous and Next project inside the main; their preview, the back-to-top band and the lightbox between the main and the footer.
    expect(html).toMatch(/^<header class="site-nav">.*<\/header><main class="case-study archivo-italic">x<nav class="case-neighbours" aria-label="Suggested Projects">.*<\/nav><\/main><div class="home-dot-anchor row-dot" aria-hidden="true">.*<\/div><div class="index-dock"[^>]*><\/div><div class="back-to-top"><button type="button" class="home-dot back-to-top-dot"[^>]*>.*<\/button><\/div><dialog class="lightbox" aria-label="Image, larger">.*<\/dialog><div class="zoom-pill" aria-hidden="true"><\/div><footer class="site-foot case-foot">.*<\/footer>$/);
    expect(html.match(/<main[ >]/g)).toHaveLength(1);
    expect(read("app/(site)/work/page.tsx").match(/<main[ >]/g)).toHaveLength(1);
  });

  it("lays the article out as the 12 columns, one gap between rows, each block alone in its row", () => {
    const frame = rule(".case-study");
    expect(frame).toMatch(/--block-gap: clamp\(40px, 5vw, 72px\);/);
    expect(frame).toMatch(/--col: calc\(100% \/ var\(--seam-columns\)\);/);
    // The frame's width and side room are the shared rule's (tokens.test.ts), not this section's.
    expect(section).not.toMatch(/max-width: \d+px|padding-inline: clamp/);
    // One row rule for the article and the editor's drop zone (docs/specs/editor-canvas-grid.md): the zone takes the article's tracks.
    expect(rule(".case-study :is(article, [data-puck-dropzone])")).toMatch(/display: grid; align-items: start;/);
    expect(rule(".case-study :is(article > :not(.case-header, :has(.case-header), [data-puck-dropzone]), [data-puck-dropzone] > :not(.editor-strip))")).toMatch(/margin-top: var\(--block-gap\);/);
    expect(section).not.toMatch(/row-gap: var\(--block-gap\)/);
    expect(rule(".case-study article")).toMatch(/grid-template-columns: repeat\(var\(--seam-columns\), minmax\(0, 1fr\)\);/);
    expect(rule(".case-study [data-puck-dropzone]")).toMatch(/grid-template-columns: subgrid;/);
    expect(rule(".case-study :is(article, [data-puck-dropzone]) > *")).toMatch(/grid-column: 1 \/ -1; min-width: 0;/);
  });

  it("keeps type on columns 2 to 9 and a wide image on 1 to 10 from 700px, and everything on 1 to 12 under it", () => {
    const from700 = squash(section.match(/@media \(min-width: 700px\) {\n  :is\(article, \.editor-block\) > :is\(\.rich-text[\s\S]*?\n}\n/)?.[0] ?? "");
    // Only a block's root: the editor's own markup has a .rich-text inside the block's, which must not step in again.
    const root = ":is(article, .editor-block) > ";
    expect(from700).toContain(
      `${root}:is(.rich-text, .section-heading, .block-image-inline), .case-header > :not(img, picture, dl) { margin-inline: var(--col) calc(var(--col) * 3); }`,
    );
    // The cover and the metrics keep to themselves.
    expect(from700).not.toContain(".case-header h1");
    expect(from700).toContain(`${root}.block-image-wide { margin-right: calc(var(--col) * 2); }`);
    expect(from700.match(/margin-(?:left|right|inline)/g)).toHaveLength(2);
    // An upright tablet centers them: one column free on each side, and a wide image on all 12.
    const tablet = squash(section.match(/@media \(min-width: 700px\) and \(width < 900px\) {\n  :is\(article[\s\S]*?\n}\n/)?.[0] ?? "");
    expect(tablet).toContain(`${root}:is(.rich-text, .section-heading, .block-image-inline), .case-header > :not(img, picture, dl) { margin-inline: var(--col); }`);
    expect(tablet).toContain(`${root}.block-image-wide { margin-right: 0; }`);
    expect(tablet).toContain(".rich-text :is(p, ul, ol, blockquote) { max-width: none; }");
    expect(squash(section)).toContain("@media (min-width: 700px) and (width < 900px) { .case-header { --headline-room: calc(100cqw * (var(--seam-columns) - 2) / var(--seam-columns)); } }");
    // Wider, the header's words are centered on 3 to 10.
    const wide = "@media (min-width: 900px) { .case-header > :not(img, picture, dl) { margin-inline: calc(var(--col) * 2); } }";
    expect(squash(section)).toContain(wide);
    // No block is moved off the first column anywhere else, so under 700px all of them span 1 to 12.
    const elsewhere = squash(section).replace(from700, "").replace(tablet, "").replace(wide, "").replace(/\.editor-[^{]*{[^}]*}/g, "");
    // List marks sit on the text seam, not in the gutter.
    // One block goes the other way, out past the columns: an edge to edge one gives back the frame's gutter on both
    // sides, at every width (docs/specs/edge-to-edge-blocks.md), and keeps its caption inside the columns.
    expect(elsewhere.match(/margin-(?:left|right|inline):[^;]*;/g)).toEqual(["margin-inline: 0;", "margin-inline: calc(-1 * var(--frame-edge));"]);
    // On the canvas the block inside an edge to edge frame drops its default columns' margins at every width.
    expect(squash(section)).toContain(".case-study [data-edge] > .editor-block > .editor-pick + * { margin-inline: 0; }");
    expect(squash(section)).toContain(".case-study :is(article, [data-puck-dropzone]) > [data-edge] { grid-column: 1 / -1; max-width: none; margin-inline: calc(-1 * var(--frame-edge)); }");
    expect(squash(section)).toContain(".case-study [data-edge] :is(figcaption, .ba-labels, .slide-nav, .slide-pips, .slide-captions) { padding-inline: var(--frame-edge); }");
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

  it("lets every other block take a placement, written on their root the same way and only when given", () => {
    const placement = { start: 4, span: 5 };
    const at = 'data-start="4" data-span="5"';
    expect(render(createElement(SectionHeading, { title: "T", placement }))).toContain(`<div class="section-heading" ${at}>`);
    expect(render(createElement(SectionHeading, { title: "T", anchor: "t", placement }))).toContain(`<div id="t" class="section-heading" ${at}>`);
    expect(render(createElement(BeforeAfter, { ...beforeAfter, placement }))).toContain(`class="before-after" ${at}>`);
    expect(render(createElement(Embed, { ...embed, placement }))).toContain(`<figure class="embed" ${at}>`);
    expect(render(createElement(Divider, { space: 48, placement }))).toContain(`<hr class="divider" ${at} `);
    expect(render(createElement(Spacer, { height: 96, placement }))).toContain(`class="spacer" ${at} `);
  });

  it("places those two by the shared rules, which key on the attribute and name no block, so a block with none keeps its columns", () => {
    // The placed rule matches a root by data-start alone, and is more specific than the side margins' rule (three parts against two),
    // so a placed heading or before and after gives up its margins and an unplaced one keeps them.
    const placed = ".case-study :is(article, [data-puck-dropzone]) > [data-start]";
    expect(section).toContain(`${placed} {`);
    // Besides it, the rules keyed on data-start alone are the touching text blocks' padding (4b) and a text's line, which its columns set.
    expect(section.match(/\[data-start\]/g)).toHaveLength(3);
    expect(section).toContain(".rich-text[data-start][data-span] :is(p, ul, ol, blockquote) {");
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
    // Only the two text blocks are padded, the placed element or the editor's wrapper that holds one: never images, video or before/after.
    const pad = rule.match(/> :is\(([^{]*)\)\[data-start\] {\s*padding-right: var\(--touch-right, 0\);/)?.[1] ?? "";
    expect(pad).toContain(".rich-text, .section-heading");
    expect(pad).not.toMatch(/block-image|video|before-after/);
  });
});

describe("image", () => {
  it("picks a class from the size, which sets the whole seam columns the figure keeps", () => {
    for (const size of ["inline", "wide", "full"] as const) {
      expect(render(createElement(Image, { id: "i", image: img, size }))).toContain(`class="block-image block-image-${size}"`);
    }
    // The columns are set with the other blocks' (page frame, above): no size carries a width of its own.
    expect(section).not.toMatch(/\.block-image-(?:inline|wide|full)\s*{[^}]*max-width/);
  });

  it("scales images to their column with no crop, filter, blend, tint or opacity, bar the one centered crop of the after image", () => {
    expect(rule(".block-image img")).toMatch(/width: 100%; height: auto;/);
    const crop = /object-fit: cover; object-position: center;/g;
    expect(rule(".ba-box > :is(img, picture) + img,\n.ba-box > :is(img, picture) + picture > img").match(crop)).toHaveLength(1);
    // A picture is cropped only in a box a person gave a shape, and an embed's box always has one.
    const shaped = squash(section).replace(/[^{}]*\[data-shape\][^{}]*\{[^}]*\}/g, "");
    expect(shaped.replace(crop, "").replace("aspect-ratio: var(--embed-aspect);", "")).not.toMatch(/object-fit|object-position|filter|blend|opacity|mask|aspect-ratio/);
    const html = render(createElement(Image, { id: "i", image: img, size: "full" }));
    expect(html).toContain('width="1200" height="800" loading="lazy" decoding="async"');
  });

  it("fills a shape it was given, cropped and never stretched, and asks for a file wide enough", () => {
    const shaped = render(createElement(Image, { id: "i", image: img, size: "full", shape: 0.75, caption: "C" }));
    expect(shaped).toMatch(/<img [^>]*data-shape="" style="--shape:0.75"\/><figcaption>/);
    expect(rule(".block-image img[data-shape]")).toMatch(/aspect-ratio: var\(--shape\); object-fit: cover;/);
    // 1200 by 800 in a box half as wide for its height: drawn at twice the box's width.
    expect(zoomOf(1200, 800, 0.75)).toBe(2);
    expect(zoomOf(1200, 800, 3)).toBe(1);
    expect(zoomOf(1200, 800)).toBe(1);
    expect(sizesFor(6)).toBe("(min-width: 768px) min(50vw, 640px), 100vw");
    expect(sizesFor(6, 2)).toBe("(min-width: 768px) min(100vw, 1280px), 200vw");
    expect(render(createElement(Image, { id: "i", image: img, size: "full" }))).not.toMatch(/data-shape|data-resize-height|style=/);
  });

  it("gives a video and a before and after the shape on their box: a loop covers it, a player keeps the whole video", () => {
    const shape = 2;
    const loop = render(createElement(LoopFigure, { videoId: "1", mode: "loop", poster, shape, reduced: false, started: true, state: { playing: true, pausedByPerson: false } }));
    expect(loop).toMatch(/class="video-box" data-resize-height="" data-shape="" style="--shape:2;--own:[\d.]+"/);
    expect(render(createElement(Video, { videoId: "1", mode: "player", poster, shape }))).toMatch(/data-shape="" style="--shape:2"/);
    expect(render(createElement(BeforeAfter, { id: "b", before: img, after: img, labels: { before: "", after: "" }, startPosition: 50, shape }))).toMatch(/class="ba-box ba-p50" data-resize-height="" data-shape="" style="--shape:2"><img (?![^>]*data-shape)/);
  });

  it("keeps a least height under text and a heading", () => {
    expect(rule(".rich-text,\n.section-heading")).toMatch(/min-height: var\(--min-height, 0\);/);
    expect(render(createElement(SectionHeading, { title: "T", minHeight: 200 }))).toContain('style="--min-height:200px"');
    expect(render(createElement(SectionHeading, { title: "T" }))).not.toContain("style=");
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
    // Marked there for the frame to measure, and no magnifier (nothing opens larger while editing): nothing else differs.
    expect(plain).toMatch(/<button type="button" class="zoom-open"[^>]*>.*<\/button><\/figure>$/);
    expect(canvas.replace(' data-resize-height=""', "")).toBe(plain.replace(/<button type="button" class="zoom-open".*<\/button>/, ""));
    expect(render(createElement(Image, { id: "i", image: img, caption: "C", size: "wide", link: "" }))).toBe(plain);
    expect(plain).not.toContain("<a");
  });

  it("sizes the anchor to the image, outlines it under the pointer and keeps the ring's offset on focus", () => {
    expect(rule(".block-image a")).toMatch(/display: block;/);
    const hover = rule(".block-image a:hover:not(:where(:root:not([data-keys-idle])) :focus-visible)");
    expect(hover).toMatch(/outline: var\(--rule-outline\) solid var\(--fg\); outline-offset: 0;/);
    expect(hover).not.toMatch(/transition|border/);
  });

});

describe("glyphs, divider, spacer", () => {
  it("adds no quotation marks, and one glyph: the bullet's mono +, hidden from screen readers", () => {
    const contents = section.match(/content:\s*[^;]+;/g)?.map((c) => c.replace(/\s+/g, " "));
    expect(new Set(contents)).toEqual(new Set(['content: "";', 'content: "+";', 'content: "+" / "";', "content: counter(item);"]));
    expect(section).not.toMatch(/quotes:/);
  });

  it("gives Divider and Spacer their room in px, the divider's room its own box in place of the block gap", () => {
    expect(render(createElement(Divider, { space: 24 }))).toBe('<hr class="divider" style="--divider-space:24px"/>');
    expect(render(createElement(Spacer, { height: 96 }))).toBe('<div aria-hidden="true" class="spacer" style="--spacer-height:96px"></div>');
    expect(rule(".divider")).toMatch(/padding-block: var\(--divider-space\);/);
    expect(rule(".divider::before")).toMatch(/border-top: var\(--rule-slab\) solid var\(--color-rule\);/);
    expect(rule(".spacer")).toMatch(/height: var\(--spacer-height\);/);
  });
});

describe("embed", () => {
  it("plays the prototype in a sandbox that can't take over the page, named, loaded late and allowed full screen", () => {
    const out = render(createElement(Embed, embed));
    expect(out).toContain('src="https://embed.figma.com/proto/abc?scaling=contain" title="Flow"');
    expect(out).toMatch(/<iframe [^>]*loading="lazy"[^>]*allowFullScreen=""/i);
    const sandbox = out.match(/sandbox="([^"]*)"/)![1];
    expect(sandbox).toContain("allow-scripts");
    expect(sandbox).not.toContain("top-navigation");
    expect(out).toContain("<figcaption>C</figcaption>");
    expect(render(createElement(Embed, { ...embed, title: "" }))).toContain('title="Figma prototype"');
  });

  it("a plain page keeps its desktop height on a phone held upright; Figma, a Make card and the canvas do not (Bernardo, Dec 30, 2026)", () => {
    const demo = { ...embed, src: "https://demo.example.com/", aspect: 16 / 9 };
    // Ten columns of the 1280px frame over 16 to 9: 600px.
    const out = render(createElement(Embed, { ...demo, placement: { start: 2, span: 10 } }));
    expect(out).toContain('data-phone-tall="" style="--embed-aspect:1.7777777777777777;--embed-tall:600px"');
    // No columns stored: the block's own ten. Edge to edge: all twelve.
    expect(render(createElement(Embed, demo))).toContain("--embed-tall:600px");
    expect(pageTall(16 / 9, 12)).toBe(720);
    expect(pageTall(0.5614, 4)).toBe(760);
    // The canvas draws it too: the editor on a phone shows what visitors see. Its frame takes the height points away there.
    expect(render(createElement(Embed, { ...demo, editing: true }))).toContain('data-phone-tall=""');
    // Figma fits itself inside any box, and a card is a poster.
    expect(render(createElement(Embed, embed))).not.toContain("phone-tall");
    expect(render(createElement(Embed, { ...embed, src: "https://three-random-words.figma.site/", card: "run" }))).not.toContain("phone-tall");
    const phone = squash(css.match(/@media \(width < 700px\) and \(orientation: portrait\) \{\s*\.embed-box\[data-phone-tall\] \{[^}]*\}\s*\}/)?.[0] ?? "");
    expect(phone).toBe("@media (width < 700px) and (orientation: portrait) { .embed-box[data-phone-tall] { width: 100%; min-height: min(var(--embed-tall), 85vh); min-height: min(var(--embed-tall), 85svh); } }");
  });

  it("holds its shape, and with no link is a slot that says what to do", () => {
    expect(render(createElement(Embed, embed))).toContain('style="--embed-aspect:1.5"');
    expect(rule(".embed-box")).toMatch(/aspect-ratio: var\(--embed-aspect\);/);
    const empty = render(createElement(Embed, { ...embed, src: "", caption: undefined }));
    expect(empty).toContain("<span>Embed<span>Paste a link in Settings</span></span>");
    expect(empty).not.toMatch(/iframe|figcaption/);
  });

  it("keeps a Make project behind a card: nothing is asked of Figma until a press", () => {
    const site = { ...embed, src: "https://three-random-words.figma.site/", poster: img };
    const run = render(createElement(Embed, { ...site, card: "run" as const }));
    expect(run).not.toContain("<iframe");
    expect(run).toMatch(/<img [^>]*loading="lazy"/);
    expect(run).toMatch(/<button type="button" class="btn" data-make="here"><svg[^]*<\/svg>Run it here<\/button>/);
    // On a phone, a link to it in a new tab stands in for the button: the stylesheet shows one of the two.
    expect(run).toMatch(/<a class="btn" href="https:\/\/three-random-words\.figma\.site\/" target="_blank" rel="noreferrer" data-make="away"><svg[^]*<\/svg>Open project<\/a>/);
    expect(squash(css)).toContain('@media (min-width: 768px) and (min-height: 500px), (min-width: 768px) and (pointer: fine) { .embed-box .btn[data-make="here"] { display: inline-flex; } .embed-box .btn[data-make="away"] { display: none; } }');
    // An upload's picture lends its img to the box's grid, and its source lines must not join it: the button's corner moves up.
    expect(css).toMatch(/\npicture > source {\s*display: none;\s*}/);
    expect(rule(".embed-box img")).toMatch(/object-fit: cover; object-position: center;/);
    const open = render(createElement(Embed, { ...site, src: "https://www.figma.com/make/AbC123/x", card: "open" as const }));
    expect(open).not.toContain("<iframe");
    expect(open).toMatch(/<a class="btn" href="https:\/\/www\.figma\.com\/make\/AbC123\/x" target="_blank" rel="noreferrer"><svg[^]*<\/svg>Open in Figma Make<\/a>/);
    // No poster yet: still a way in, and not the empty slot.
    for (const card of ["run", "open"] as const) expect(render(createElement(Embed, { ...site, card, poster: undefined }))).not.toMatch(/<img|Paste a link/);
    // No card: the frame as it was, and no button. No link: the slot, card or not.
    expect(render(createElement(Embed, site))).not.toMatch(/class="btn"|<img/);
    expect(render(createElement(Embed, { ...site, src: "", card: "run" as const }))).toContain("Paste a link in Settings");
    expect(read("components/blocks/EmbedFrame.tsx")).not.toContain("top-navigation");
  });
});

describe("embed, a trusted widget", () => {
  const map = widgetOf("https://ask-the-map.bernardodesigns.com/map/embed")!;
  const widget = { ...embed, src: "", widget: map };
  const placement = { start: 3, span: 6 };
  const at = 'data-start="3" data-span="6"';

  it("holds the widget's space on the server, with a plain link for a visitor without scripts and no frame yet", () => {
    const out = render(createElement(Embed, { ...widget, placement }));
    expect(out).toContain(`<figure class="embed" ${at}><div class="widget-box" data-widget="">`);
    expect(out).toContain('<noscript><p class="embed-link"><a href="https://ask-the-map.bernardodesigns.com/map/embed" target="_blank" rel="noreferrer">Open Ask the map in a new tab</a></p></noscript>');
    expect(out).toContain("<figcaption>C</figcaption>");
    // The frame is added in the browser, where the theme is known. No shape, no corner points, no card.
    expect(out).not.toMatch(/<iframe|style=|data-resize-height|class="btn"|<img|Paste a link/);
  });

  it("draws nothing around it: no shape, as tall as the widget says, and one link when it can't run", () => {
    expect(rule(".widget-box")).toBe(`.widget-box { height: var(--widget-height, ${WIDGET_HEIGHT.hold}px); }`);
    expect(rule('.widget-box[data-widget="link"]')).toMatch(/height: auto;/);
    expect(rule(".widget-box iframe")).toMatch(/width: 100%; height: 100%; border: 0;/);
    for (const selector of [".widget-box", '.widget-box[data-widget="link"]', ".widget-box iframe"]) expect(rule(selector)).not.toMatch(/background|outline|box-shadow|border: [^0]/);
    // Not the Figma box: no shape is set on it, so nothing has to be taken back.
    expect(render(createElement(Embed, widget))).not.toContain("embed-box");
  });

  it("locks a widget to scripts alone, and leaves Figma's frame as it was", () => {
    const frame = read("components/blocks/WidgetFrame.tsx");
    expect(frame).toContain('const SANDBOX = "allow-scripts";');
    expect(frame).toContain('<iframe src={src} title={title} sandbox={SANDBOX} loading="lazy" ref={frame} />');
    expect(frame).not.toMatch(/allow-same-origin|allow-forms|allow-popups|top-navigation|\ballow=|allowFullScreen/);
    expect(read("components/blocks/EmbedFrame.tsx")).toContain('const SANDBOX = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox";');
    // A Figma link is framed as it always was, widget or no widget in the code.
    expect(render(createElement(Embed, embed))).toMatch(/<div class="embed-box" data-resize-height="" style="--embed-aspect:1.5"><iframe src="https:\/\/embed\.figma\.com\/proto\/abc\?scaling=contain" title="Flow" sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox" loading="lazy" allow="fullscreen" allowFullScreen=""><\/iframe><\/div>/i);
  });
});

describe("video, before and after and the /work separator", () => {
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
    expect(facade).toMatch(/class="video-box video-facade" data-resize-height=""><img [^>]*\/><button type="button" class="btn">/);
    const loop = render(createElement(LoopFigure, { videoId: "1", mode: "loop", poster, reduced: false, started: true, state: { playing: true, pausedByPerson: false } }));
    expect(loop).toMatch(/class="video-box" data-resize-height=""><img [^>]*\/><iframe [^>]*><\/iframe><button/);
    expect(rule(":is(.video-facade, .embed-box) .btn::after")).toMatch(/inset: 0;/);
    expect(section.match(/\.btn::after/g)).toHaveLength(1);
  });

  it("shows a loop's toggle in full on the poster, and as one 44px block with its name kept once the loop has started", () => {
    const loop = { videoId: "1", mode: "loop", poster, reduced: false } as const;
    const onPoster = render(createElement(LoopFigure, { ...loop, started: false, state: { playing: false, pausedByPerson: false } }));
    expect(onPoster).toMatch(/<button type="button" class="btn"><svg[^]*<\/svg>Play video<\/button>/);
    for (const playing of [true, false]) {
      const started = render(createElement(LoopFigure, { ...loop, started: true, state: { playing, pausedByPerson: !playing } }));
      expect(started).toMatch(new RegExp(`<button type="button" class="btn" data-compact=""><svg[^]*</svg>${playing ? "Pause" : "Play"} video</button>`));
    }
    expect(rule(".video-box .btn[data-compact]")).toMatch(/width: 44px; padding: 0; gap: 0; font-size: 0;/);
    // The full player's Play button is never compact.
    expect(render(createElement(Video, { videoId: "1", mode: "player", poster }))).not.toContain("data-compact");
  });

  it("insets the button from the box's left and bottom edges by 12px to 24px, on a ground fill", () => {
    expect(rule(".video-box")).toMatch(/--video-inset: clamp\(12px, 1\.5vw, 24px\);/);
    expect(rule(".video-box .btn")).toMatch(/margin: 0 0 var\(--video-inset\) var\(--video-inset\); background: var\(--ground\);/);
  });

  it("draws the handle as a 2px line with a 1px ground line each side and a 44px grip that trades colors under pointer or keyboard focus", () => {
    expect(rule(".ba-line")).toMatch(/width: 4px; background: var\(--fg\); border-inline: var\(--rule-divider\) solid var\(--ground\);/);
    expect(rule(".ba-grip")).toMatch(/width: 44px; height: 44px; background: var\(--ground\); color: var\(--fg\); border: var\(--rule-divider\) solid var\(--fg\);/);
    expect(rule(".ba-box input:is(:hover, :active, :where(:root:not([data-keys-idle])) :focus) ~ .ba-handle .ba-grip")).toMatch(/background: var\(--fg\); color: var\(--ground\);/);
    expect(rule(":where(:root:not([data-keys-idle])) .ba-box input:focus-visible ~ .ba-handle .ba-grip")).toMatch(/outline: var\(--rule-outline\) solid var\(--fg\);/);
  });

  it("shows grab at rest and grabbing while held, and lets a vertical swipe scroll", () => {
    expect(rule(".ba-box input")).toMatch(/cursor: grab; touch-action: pan-y;/);
    expect(rule(".ba-box input:active")).toMatch(/cursor: grabbing;/);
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
    expect(css).toMatch(/--type-quote: clamp\(20px, 1vw \+ 17\.5px, 30px\);/);
    expect(rule(":is(.rich-text, .case-header) :is(p, li)")).toMatch(/font-family: var\(--font-sans\); font-size: var\(--type-reading\); font-weight: 400;/);
    expect(rule(":is(.rich-text, .case-header, .ProseMirror) > blockquote p")).toMatch(/font-family: var\(--font-archivo-italic\); font-size: var\(--type-quote\); font-style: italic; font-weight: 400; line-height: 1\.3;/);
  });

  it("keeps a line of reading text to 30 type sizes inside its columns, and steps a quote's text half a column off its rule", () => {
    // Text with no columns of its own is never wider than 30 type sizes, about 75 characters of Archivo. Images keep the seams.
    expect(rule(".rich-text > :is(p, ul, ol, blockquote),\n.case-header > :is(p, ul, ol, blockquote),\n.tiptap.ProseMirror > :is(p, ul, ol, blockquote)")).toMatch(/max-width: calc\(var\(--type-reading\) \* 30\);/);
    expect(rule(":is(.rich-text, .case-header, .ProseMirror) > blockquote p")).toMatch(/max-width: calc\(var\(--type-quote\) \* 30\);/);
    expect(section).not.toMatch(/--reading-|--wide-cols/);
    // Half a column, less the 3px rule: a 24th of 12 columns under 700px, a 16th of a text block's 8 from 700px, half the header's.
    expect(rule(":is(.rich-text, .case-header) > blockquote,\n.rich-text .tiptap.ProseMirror > blockquote")).toMatch(/border-left: 3px solid var\(--fg\);/);
    expect(rule(".rich-text > blockquote,\n.rich-text .tiptap.ProseMirror > blockquote")).toMatch(/padding-left: calc\(100% \/ 24 - 3px\);/);
    expect(rule(".case-header > blockquote")).toMatch(/padding-left: calc\(var\(--col\) \/ 2 - 3px\);/);
    expect(section).toMatch(/@media \(min-width: 700px\) {\s*\.rich-text > blockquote,\s*\.rich-text \.tiptap\.ProseMirror > blockquote {\s*padding-left: calc\(100% \/ 16 - 3px\);/);
  });

  it("sets strong to 600 and em to a real italic at the weight around it, code never under 16px", () => {
    const text = ":is(.rich-text, .case-header)";
    expect(rule(`${text} strong`)).toMatch(/font-weight: 600;/);
    // em sets the italic file and the style and no weight, so it takes 400 in body copy and 600 in a strong. In a quote, which is italic, it goes upright.
    expect(rule(`${text} em`)).toMatch(/font-family: var\(--font-archivo-italic\); font-style: italic;/);
    expect(rule(`${text} em`)).not.toMatch(/font-weight/);
    expect(rule(`${text} strong`)).not.toMatch(/font-style/);
    // The italic is the Archivo Italic file, set by the case study frame, and no browser may slant an upright one.
    expect(css).toMatch(/\nhtml {[^}]*font-synthesis-style: none;/);
    // List marks are mono at 16px, inside the direction's 12 to 16px limit, and share a baseline with the item's text.
    expect(rule(`${text} :is(ul, ol) > li::before`)).toMatch(/font-family: var\(--font-mono\); font-size: var\(--type-mono-max\);/);
    expect(rule(`${text} :is(ul, ol) > li`)).toMatch(/display: grid; grid-template-columns: calc\(0\.6 \* var\(--type-mono-max\)\) minmax\(0, 1fr\); column-gap: 0\.6em; align-items: baseline;/);
    expect(section).not.toMatch(/top: calc\(var\(--type-reading\)/);
    // Every slab heading is 0.9, in SlabHeading and in text.
    expect(rule(`${text} :is(h2, h3)`)).toMatch(/line-height: var\(--leading-statement\);/);
    // The fill behind the headline is gone, so selected title text looks as it does everywhere else.
    expect(css).not.toContain(".case-header h1::selection");
    expect(rule(`${text} code`)).toMatch(/font-family: var\(--font-mono\); font-size: max\(0\.9em, var\(--type-body-min\)\);/);
  });

  it("sets h2 at a section title's size, h3 as Anton at 36px, h4 as mono 700, and none of them under a slab", () => {
    const text = ":is(.rich-text, .case-header)";
    expect(rule(`${text} :is(h2, h3)`)).toMatch(/font-family: var\(--font-display\);/);
    // Bernardo, Dec 30, 2026: no top border on H2 and H3 in text. The Section heading block keeps its slab.
    expect(rule(`${text} :is(h2, h3)`)).not.toMatch(/border|padding-top/);
    expect(rule(`${text} h2`)).toMatch(/font-size: var\(--type-section\);/);
    expect(rule(`${text} h3`)).toMatch(/font-size: var\(--type-heading-min\);/);
    expect(rule(`${text} h4`)).toMatch(/font-family: var\(--font-mono\); font-size: var\(--type-mono-max\); font-weight: 700;/);
    expect(rule(`${text} h4`)).not.toMatch(/border/);
  });

  it("steps text headings down on a phone only: section title 36, h2 31, h3 26 (Bernardo, Dec 30, 2026)", () => {
    expect(css).toMatch(/--type-text-h2-phone: 31px;/);
    expect(css).toMatch(/--type-text-h3-phone: 26px;/);
    // Under 720px a section title is on its 36px floor (5vw is 36px at 720).
    expect(css).toMatch(
      /@media \(width < 720px\) \{\s*:is\(\.rich-text, \.case-header\) h2 \{\s*font-size: var\(--type-text-h2-phone\);\s*\}\s*:is\(\.rich-text, \.case-header\) h3 \{\s*font-size: var\(--type-text-h3-phone\);\s*\}\s*\}/,
    );
    // The Section heading block is not text: it keeps the section size at every width.
    expect(rule(".slab-heading-section")).toMatch(/--slab-heading-size: var\(--type-section\);/);
    expect(css).not.toMatch(/@media \(width < 720px\) \{[^@]*slab-heading/);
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
    expect(h1).toMatch(/font-family: var\(--font-display\); font-size: min\(var\(--type-headline\), calc\(var\(--headline-room\) \/ var\(--headline-fit, 1\)\)\); line-height: var\(--leading-statement\); text-transform: uppercase; overflow-wrap: normal; hyphens: manual;/);
    expect(h1).not.toMatch(/background|color:|padding/);
  });

  it("spaces the header by top margins: the headline's, whatever follows it as the summary, and the summary's own nodes", () => {
    expect(rule(".case-header > h1")).toMatch(/margin-top: clamp\(0\.875rem, 1\.4vw, 1\.125rem\);/);
    expect(rule(".case-header > h1 + :not(img, dl)")).toMatch(/margin-top: clamp\(1\.125rem, 2\.2vw, 1\.75rem\);/);
    expect(rule(".case-header > h1 ~ :not(img, dl) + :not(img, dl)")).toMatch(/margin-top: 1\.25rem;/);
    expect(rule(".case-header > dl")).toMatch(/margin-top: clamp\(1\.75rem, 3\.1vw, 2\.5rem\);/);
    expect(rule(".case-header")).not.toMatch(/gap/);
  });

  it("sets the eyebrow in mono at 0.06em, and keeps no rule for a cover image", () => {
    expect(rule(".case-eyebrow")).toMatch(/font-family: var\(--font-mono\); font-size: var\(--mono-size\); letter-spacing: 0\.06em; text-transform: uppercase;/);
    expect(section).not.toMatch(/\.case-header > (img|picture|\.empty-slot)/);
  });

  it("sets a study's labels on their own bold line over the eyebrow, and draws no line for none", () => {
    expect(rule(".case-labels")).toMatch(/margin-bottom: 2px; font-family: var\(--font-mono\); font-size: var\(--mono-size\); font-weight: 700; letter-spacing: 0\.06em; text-transform: uppercase;/);
    const base = { title: "T", client: "C", role: "R", summary: null };
    const html = render(createElement(CaseStudyHeader, { ...base, labels: ["Built with AI", "Designed for AI"] }));
    expect(html).toContain('<header class="case-header"><div class="case-labels"><span>Built with AI</span><span aria-hidden="true"> · </span><span>Designed for AI</span></div><div class="case-eyebrow">');
    for (const labels of [undefined, []]) expect(render(createElement(CaseStudyHeader, { ...base, labels }))).toContain('<header class="case-header"><div class="case-eyebrow">');
  });

  it("draws a third label after the role only when it has words, with its own dot", () => {
    // Bernardo, Dec 28, 2026: the eyebrow's third label is back, and hides while it is empty.
    const base = { title: "T", client: "C", role: "R", summary: null };
    const eyebrow = (detail?: string) => render(createElement(CaseStudyHeader, { ...base, detail })).match(/<div class="case-eyebrow">(.*?)<\/div>/)![1];
    const two = '<span>C</span> <span aria-hidden="true">·</span> <span>R</span>';
    for (const none of [undefined, "", "   "]) expect(eyebrow(none)).toBe(two);
    expect(eyebrow("2024 to 2026")).toBe(`${two} <span aria-hidden="true">·</span> <span>2024 to 2026</span>`);
    // The editor's field is an element, not a string: its place is always drawn, to type into.
    expect(render(createElement(CaseStudyHeader, { ...base, detail: createElement("i", null) }))).toContain(`${two} <span aria-hidden="true">·</span> <span><i></i></span>`);
  });

  it("draws every horizontal rule in one token, which is the header anchor's concrete in both themes (Bernardo, Dec 30, 2026)", () => {
    // One mix, the anchor's own, so the rules and the band are one color. It is mixed from --fg, which the themes trade.
    const mix = "color-mix(in srgb, var(--fg) 74%, transparent)";
    expect(css).toContain(`--color-concrete: ${mix};`);
    expect(css).toMatch(/\.case-header > \.case-anchor \{[^}]*\scolor: color-mix\(in srgb, var\(--fg\) 74%, transparent\);/);
    expect(css.split(mix)).toHaveLength(3);
    // The rules' token is declared once, beside the theme's own colors, and is the only reader of concrete: no theme
    // block sets either again, so one line changes every rule in light and in dark.
    expect(css.match(/--color-rule:/g)).toHaveLength(1);
    expect(css.match(/--color-concrete:/g)).toHaveLength(1);
    expect(css).toMatch(/:root \{[^}]*--color-rule: var\(--color-concrete\);/);
    expect(css.match(/var\(--color-concrete\)/g)).toHaveLength(1);
    // Every rule reads it: the slab (index rows, headings, section titles), the list's last rule, the editor's index
    // rows, a Divider, a metric.
    expect(css).toMatch(/^\.slab \{\s*border-top: var\(--rule-slab\) solid var\(--color-rule\);\s*\}/m);
    expect(css).toMatch(/\.index-list \{[^}]*border-bottom: var\(--rule-slab\) solid var\(--color-rule\);/);
    expect(css).toMatch(/\.index-edit-row \{[^}]*border-top: var\(--rule-slab\) solid var\(--color-rule\);/);
    // Home's thin rules under the name and the story read it too.
    expect(css).toMatch(/^\.home-rule \{[^}]*background: var\(--color-rule\);/m);
    // And the thin rule over a case study's footer.
    expect(css).toMatch(/^\.case-foot::before \{[^}]*background: var\(--color-rule\);/m);
    // And the rule over the phone's preview window, which is the weight of home's rules.
    expect(css).toMatch(/^\.index-dock \{[^}]*border-top: var\(--rule-outline\) solid var\(--color-rule\);/m);
    expect(css.match(/var\(--color-rule\)/g)).toHaveLength(8);
    // A rule can be drawn as a filled box, not a border (home's and the footer's are): none of rule height is left
    // filled with the type color. What stays is not a page rule: the progress lines and their tracks, the Under
    // Construction slab, a widget's waiting line, the anchor's own lines, the underscores that grow under a label.
    // The count is exact, so a new box of rule height has to be looked at here.
    const boxes = css.match(/[^{}]+\{[^{}]*height: var\(--rule-(?:outline|slab)\);[^{}]*\}/g) ?? [];
    expect(boxes).toHaveLength(11);
    expect(boxes.filter((box) => /background(?:-color)?: var\(--fg\)/.test(box))).toEqual([]);
    // Nor is a thin top or bottom border left in the type color, but the editor's add line, which is editor chrome.
    const thin = css.match(/[^{}]+\{[^{}]*border-(?:top|bottom): var\(--rule-outline\) solid var\(--fg\);[^{}]*\}/g) ?? [];
    expect(thin.map((box) => box.trim().split(/\s*\{/)[0].split("\n").at(-1))).toEqual([".editor-add::before"]);
    // No rule of slab weight is left with a color of its own, but the pink ones (the draft sheet, the progress line).
    expect(css.match(/var\(--rule-slab\) solid var\(--(?!color-rule|color-signal)[\w-]+\)/g)).toBeNull();
    // A section title needs no color of its own for its rule, and the title under it stays the type color.
    expect(rule(".slab-heading-section")).not.toMatch(/border-top-color|(^|[^-])color: /);
  });

  it("stands each metric on its own 6px rule in concrete, as wide as its column, 3 up from 700px, and draws none across the row or under the editor's add cell", () => {
    expect(rule(".case-header > dl")).not.toMatch(/border/);
    expect(rule(".case-header > dl > div")).toMatch(/padding-bottom: 1rem; border-bottom: var\(--rule-slab\) solid var\(--color-rule\);/);
    expect(rule(".case-header > dl > div")).not.toMatch(/border-top/);
    expect(rule(".case-header > dl > .case-add-metric")).toMatch(/padding-bottom: calc\(1rem \+ var\(--rule-slab\)\); border-bottom: 0;/);
    expect(section).toMatch(/@media \(min-width: 700px\) {\s*\.case-header > dl {\s*grid-template-columns: repeat\(3, minmax\(0, 1fr\)\);/);
    expect(rule(".case-header > dl dd")).toMatch(/order: -1; font-family: var\(--font-display\); font-size: var\(--type-index\); line-height: var\(--leading-row\); text-transform: uppercase;/);
    expect(rule(".case-header > dl dt")).toMatch(/font-family: var\(--font-mono\); font-size: var\(--mono-size\); letter-spacing: 0\.04em; text-transform: uppercase;/);
  });

  it("draws the header in order, with no cover image, the anchor where the cover was, and up to 3 metrics or nothing for none", () => {
    const base = { title: "T", client: "C", role: "R", summary: null };
    const html = render(createElement(CaseStudyHeader, { ...base, metrics: [1, 2, 3, 4].map((n) => ({ value: `v${n}`, label: `l${n}` })) }));
    expect(html.indexOf("case-eyebrow")).toBeLessThan(html.indexOf("<h1"));
    // The cover image left the header (Bernardo, Dec 25, 2026): the header draws no picture and no slot for one.
    expect(html).not.toMatch(/<img|<picture|empty-slot/);
    const anchored = render(createElement(CaseStudyHeader, { ...base, summary: createElement("p", null, "S"), anchor: createElement("div", { className: "case-anchor" }), metrics: [{ value: "v", label: "l" }] }));
    expect(anchored).toContain('<p>S</p><div class="case-anchor"></div><dl>');
    expect(html.indexOf("<h1")).toBeLessThan(html.indexOf("<dl>"));
    expect(html.match(/<dt>/g)).toHaveLength(3);
    expect(html).toContain("<dt>l1</dt><dd>v1</dd>");
    expect(html).toContain('<span aria-hidden="true">·</span>');
    for (const metrics of [undefined, []]) expect(render(createElement(CaseStudyHeader, { ...base, metrics }))).not.toContain("<dl");
  });
});

describe("both themes, markup and direction", () => {
  it("takes every color from --fg, --ground, the seam token or concrete, and no literal color", () => {
    expect(findLiteralColors(section, true)).toEqual([]);
    const colored = section.match(/(?:color|background|border[\w-]*|outline|fill|stroke)\s*:[^;]+;/g) ?? [];
    const tokens = new Set(colored.flatMap((decl) => [...decl.matchAll(/var\(--([\w-]+)\)/g)].map((m) => m[1])));
    expect([...tokens].filter((t) => !["fg", "ground", "color-seam", "color-concrete", "color-rule", "rule-slab", "rule-outline", "rule-divider"].includes(t))).toEqual([]);
  });

  it("renders no style attribute in a block, the header or the layout, but one custom property where a value is free", async () => {
    // The header's h1 carries its longest word's width (components/headline-fit.ts); any block the size it was dragged to.
    const fit = / style="--(?:headline-fit:[\d.]+|(?:divider-space|spacer-height):\d+px|embed-aspect:[\d.]+)"/g;
    for (const [name, node] of blocks) expect(render(node).replace(fit, ""), name).not.toMatch(/ style=/);
    expect(await layout()).not.toMatch(/ style=/);
    // The slider's runtime custom property is set through the DOM (style.setProperty), never as a style attribute.
    const files = readdirSync(path.join(root, "components/blocks")).filter((f) => f.endsWith(".tsx") && !["CaseStudyHeader.tsx", "Divider.tsx", "Spacer.tsx", "Embed.tsx", "Picture.tsx", "Video.tsx", "RichText.tsx", "SectionHeading.tsx"].includes(f));
    for (const file of files) expect(read(`components/blocks/${file}`), file).not.toMatch(/\bstyle=/);
    expect(read("components/blocks/CaseStudyHeader.tsx").match(/\bstyle=/g)).toHaveLength(1);
    expect(read("components/blocks/CaseStudyHeader.tsx")).toContain('style={{ "--headline-fit"');
    expect(read("app/(site)/work/[slug]/layout.tsx")).not.toMatch(/\bstyle=/);
  });

  it("declares no transition or animation for any of these rules", () => {
    expect(section).not.toMatch(/transition|animation|@keyframes/);
  });

  it("adds the two type jobs to the direction", () => {
    const direction = read("docs/direction.md");
    expect(direction).toMatch(/Anton \| job: [^|]*metric values/);
    expect(direction).toMatch(/JetBrains Mono \| job: [^|]*a fourth-level heading/);
  });
});

describe("stories", () => {
  it("has a story for each block and the header, and one case study in the layout's own frame", () => {
    for (const file of ["SectionHeading", "RichText", "Image", "DividerSpacer", "CaseStudyHeader", "Video", "BeforeAfter", "Embed"]) {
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
