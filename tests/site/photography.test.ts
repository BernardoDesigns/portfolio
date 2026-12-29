import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhotographyPage } from "@/components/PhotographyPage";
import { PhotoRoll, RollPages, rollSizes } from "@/components/PhotoRoll";
import { takenLabel } from "@/components/PhotoStream";

const css = fs.readFileSync("app/globals.css", "utf8");
const photo = (id: string, width: number, height: number, title = "") => ({
  id,
  title,
  href: `https://www.flickr.com/photos/76783207@N05/${id}/`,
  src: `https://live.staticflickr.com/1/${id}_abc`,
  width,
  height,
  taken: "2026-05-21",
});
type Props = Partial<Parameters<typeof PhotographyPage>[0]>;
const render = (photos: ReturnType<typeof photo>[], props: Props = {}) =>
  renderToStaticMarkup(createElement(PhotographyPage, { photos, more: "https://www.flickr.com/photos/76783207@N05", ...props }));
const own = css.slice(css.indexOf("==== Photography ===="), css.indexOf("==== Links ===="));

describe("photography page", () => {
  it("writes the month a photo was taken from the date string", () => {
    expect([takenLabel("2026-05-21"), takenLabel("2013-12-31"), takenLabel("2024-01-01")]).toEqual(["May 2026", "Dec 2013", "Jan 2024"]);
  });

  it("holds each photo's shape before its file arrives, and opens it on Flickr in a new tab", () => {
    const html = render([photo("1", 135, 240, "City of Angels"), photo("2", 240, 180)]);
    expect(html).toContain('<a href="https://www.flickr.com/photos/76783207@N05/1/" target="_blank" rel="noreferrer" style="aspect-ratio:135 / 240">');
    expect(html).toContain('alt="City of Angels"');
    expect(html).toContain('alt="Photo taken May 2026"');
    expect(css).toMatch(/\.photos li > \*\s*{[^}]*background: var\(--color-seam\);/);
  });

  it("ends with the case study's back-to-top dot, in its band between the main and the footer (Bernardo, Dec 26, 2026)", () => {
    const html = render([photo("1", 135, 240)]);
    expect(html).toMatch(/<\/main><div class="back-to-top"><button type="button" class="home-dot back-to-top-dot"[^>]*>.*<\/button><\/div><footer class="site-foot case-foot">/);
    // The dot shows once this page's own header has left the window.
    expect(fs.readFileSync("components/PhotographyPage.tsx", "utf8")).toContain('<BackToTop header=".photography > header" />');
    expect(fs.readFileSync("components/case/BackToTop.tsx", "utf8")).toContain("doc.querySelector(header)");
  });

  it("keeps only the camera, the envelope and the switch, top and bottom, when opened through the whole site's lock (Bernardo, Dec 28, 2026)", () => {
    const html = render([photo("1", 135, 240)], { closed: true });
    expect(html).toContain('<header class="site-nav" data-closed="">');
    expect(html.match(/data-glyph="[a-z]+"/g)).toEqual(['data-glyph="flickr"', 'data-glyph="email"', 'data-glyph="flickr"', 'data-glyph="email"']);
    expect(html).not.toContain(">Work<");
    expect(html).not.toContain("social-menu");
    // Open, it is the whole bar.
    expect(render([photo("1", 135, 240)])).toContain(">Work<");
  });

  it("says so in words when the stream is empty, and still links to Flickr", () => {
    const html = render([]);
    expect(html).toContain("No photos on the roll right now.");
    expect(html).not.toContain("<ol");
    expect(html).toMatch(/<a href="https:\/\/www\.flickr\.com\/photos\/76783207@N05" target="_blank" rel="noreferrer" class="btn">More on Flickr<\/a>/);
  });

  it("shows the page's own words and columns until others are kept", () => {
    const html = render([photo("1", 135, 240)]);
    expect(html).toMatch(/<h1 class="slab slab-heading" style="--headline-fit:5\.\d+">Photography<\/h1>/);
    expect(html).toContain('<div class="photography-sentence"><p>I notice things.</p></div>');
    expect(html).toContain('<div data-start="3" data-span="8" style="--frame-start:3;--frame-span:8">');
    expect(html).not.toContain("data-editing");
    expect(render([], { heading: " " })).toContain(">Photography</h1>");
  });

  it("shows the kept words and columns, and no line for an empty sentence", () => {
    const html = render([photo("1", 135, 240)], { heading: "On film", sentence: "", placement: { start: 1, span: 12 } });
    expect(html).toContain(">On film</h1>");
    expect(html).not.toContain("photography-sentence");
    expect(html).toContain('data-start="1" data-span="12"');
    expect(html).toContain('sizes="(min-width: 700px) min(1280px, 89vw), 90vw"');
    expect(render([], { sentence: null })).not.toContain("photography-sentence");
  });

  it("sets a longer word smaller, so a heading typed on /edit never leaves its column", () => {
    const fit = (heading: string) => Number(/--headline-fit:([\d.]+)/.exec(render([], { heading }))![1]);
    expect(fit("Photographically")).toBeGreaterThan(fit("Photography"));
    expect(own).toContain(`--slab-heading-size: min(var(--photography-heading), 100cqw / var(--headline-fit, ${fit("Photography")}));`);
    expect(own).toMatch(/\.photography > header\s*{\s*container-type: inline-size;/);
  });

  it("in edit mode draws the fields as they are handed in, hands the photos to the frame, and links none of them", () => {
    const html = render([photo("1", 135, 240)], {
      editing: true,
      heading: createElement("h1", { className: "slab slab-heading" }, createElement("span", { role: "textbox" }, "Photography")),
      sentence: createElement("p", { role: "textbox" }, "I notice things."),
      frame: (block) => createElement("section", null, block),
    });
    expect(html).toContain('<main class="photography" data-editing="">');
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('<div class="photography-sentence"><p role="textbox">');
    expect(html).toMatch(/<div class="photo-block"><section><ol class="photos">/);
    expect(html).not.toContain("data-start");
    expect(html).not.toContain("76783207@N05/1/");
    expect(html).toContain('<li><div style="aspect-ratio:135 / 240"><img');
  });

  it("sets every photo to the same width in one column, centered on columns 3 to 10 from 700px, with a set gutter", () => {
    expect(own).toMatch(/\.photos\s*{[^}]*flex-direction: column;[^}]*gap: 24px;/);
    expect(own.slice(own.indexOf("@media (min-width: 700px)"))).toMatch(/\.photography > \*\s*{\s*margin-inline: calc\(var\(--col\) \* 2\);/);
    expect(own).toMatch(/\.photography > :is\(\.photo-block, \.photos-work\)\s*{\s*margin-inline: 0;/);
    expect(own).toMatch(/\.photo-block > :is\(\[data-start\], \.editor-block\[data-span\]\)\s*{\s*width: calc\(100% \* var\(--frame-span\) \/ 12\);\s*margin-left: calc\(100% \* \(var\(--frame-start\) - 1\) \/ 12\);/);
    expect(own).not.toMatch(/data-shape|data-side|grid-column/);
    expect(render([photo("1", 135, 240), photo("2", 240, 180)])).not.toMatch(/data-shape|figcaption/);
  });
});

describe("photography page, its own photos", () => {
  const mine = (letter: string, more: object = {}) => ({ src: `/media/photography/${letter.repeat(24)}.webp`, alt: "", width: 2000, height: 1500, ...more });
  const page = (roll: { photos: ReturnType<typeof mine>[]; page: number; pages: number }, props: Props = {}) => renderToStaticMarkup(createElement(PhotographyPage, { roll, ...props }));

  it("shows a page of them, none a link, each holding its shape, and nothing leaves for Flickr", () => {
    const html = page({ photos: [mine("a", { alt: "A wall" }), mine("b", { width: 900, height: 1200 })], page: 1, pages: 1 });
    expect(html).toContain('<ol class="photos">');
    expect(html).toContain('<li><div style="aspect-ratio:2000 / 1500"><picture>');
    expect(html).toContain('<li><div style="aspect-ratio:900 / 1200"><picture>');
    expect(html).toContain('alt="A wall"');
    expect(html).toContain(`sizes="${rollSizes(8).replace(/"/g, "&quot;")}"`);
    expect(html.match(/loading="lazy"/g)).toHaveLength(1);
    // No photo is a link: the only link in the main is the row at its end, which goes home.
    const main = html.slice(html.indexOf("<main"), html.indexOf('<nav class="photos-work"'));
    expect(main).not.toMatch(/flickr/i);
    expect(main).not.toContain("<a ");
    expect(html).toContain('<div class="photos-more"></div>');
  });

  it("ends with one index row, See selected work, to home's list, while the site is open (Bernardo, Dec 29, 2026)", () => {
    const html = page({ photos: [mine("a")], page: 2, pages: 3 });
    expect(html).toContain(
      '</nav></div><nav class="photos-work" aria-label="Selected work"><ul class="index-list"><li><a class="slab index-row" href="/#work"><span class="index-title">See selected work</span><span class="index-way"><svg',
    );
    expect(html).toMatch(/<\/svg><\/span><\/a><\/li><\/ul><\/nav><\/main><div class="back-to-top">/);
    expect(html.match(/photos-work/g)).toHaveLength(1);
    expect(html).not.toContain("index-num");
    expect(html).not.toContain("data-closed");
    // In edit mode it leaves the canvas for the editor's own window, as the bar's links do.
    expect(page({ photos: [mine("a")], page: 1, pages: 1 }, { editing: true })).toContain('<a href="/edit#work" target="_top" class="slab index-row">');
    expect(own).toMatch(/\.photos-more:has\(\+ \.photos-work\)\s*{\s*margin-bottom: 0;\s*}/);
    expect(own).toMatch(/\.photos-work\s*{\s*margin-top: clamp\(48px, 8vw, 120px\);\s*}/);
    expect(css).toMatch(/\.index-row > \.index-title:first-child\s*{\s*grid-column: 1 \/ 3;\s*}/);
    expect(own).toMatch(/\.photography:has\(\.photos-work\) ~ \.back-to-top\s*{\s*--band-room: 16px;\s*--band-foot: calc\(16px \+ var\(--top-label\)\);\s*}/);
  });

  it("ends short while the whole site is locked: no row, the Top dot on the page arrows' line, the footer under it", () => {
    const html = page({ photos: [mine("a")], page: 2, pages: 3 }, { closed: true });
    expect(html).toContain('<main class="photography" data-closed="">');
    expect(html).not.toContain("photos-work");
    expect(html).toMatch(/<\/nav><\/div><\/main><div class="back-to-top">/);
    expect(own).toMatch(/\.photography\[data-closed\] > \.photos-more\s*{\s*margin-bottom: 0;\s*}/);
    expect(own).toMatch(/\.photography\[data-closed\] ~ \.back-to-top\s*{\s*--band-room: 16px;\s*--band-foot: 26px;\s*}/);
    // Only a page with arrows has a line for the dot to park on.
    expect(own).toMatch(/\.photography\[data-closed\]:has\(\.roll-pages\) ~ \.back-to-top\s*{\s*--band-room: 0px;\s*margin-top: -46px;\s*}/);
    expect(own).toMatch(/@media \(min-width: 700px\) {[\s\S]*\.photography\[data-closed\] ~ \.back-to-top\s*{\s*--band-foot: 40px;\s*}/);
  });

  it("says so in words when the roll is empty", () => {
    expect(renderToStaticMarkup(createElement(PhotoRoll, { photos: [], span: 8 }))).toBe('<p class="photos-none">No photos on the roll right now.</p>');
  });

  it("turns pages with the slide show's arrows as links, the count between them, and keeps an end's room", () => {
    const nav = (at: number, pages: number) => renderToStaticMarkup(createElement(RollPages, { page: at, pages }));
    expect(nav(1, 1)).toBe("");
    const first = nav(1, 3);
    expect(first).toMatch(/^<nav class="slide-nav roll-pages" aria-label="Pages of photos"><span class="roll-end"><\/span><span class="slide-count">/);
    expect(first).toContain('<a class="icon-link slide-next" aria-label="Next page" rel="next" href="/photography/2">');
    expect(first).not.toContain("Previous page");
    expect(first.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).toBe("Page 1 / of 3");
    const middle = nav(2, 3);
    expect(middle).toContain('aria-label="Previous page" rel="prev" href="/photography"');
    expect(middle).toContain('aria-label="Next page" rel="next" href="/photography/3"');
    const last = nav(3, 3);
    expect(last).toContain('href="/photography/2"');
    expect(last).toMatch(/<span class="roll-end"><\/span><\/nav>$/);
    expect(page({ photos: [mine("a")], page: 2, pages: 3 })).toContain('<div class="photos-more"><nav class="slide-nav roll-pages"');
    expect(own).toMatch(/\.roll-end\s*{[^}]*width: 44px;[^}]*height: 44px;/);
  });
});
