import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PhotoStream, takenLabel } from "@/components/PhotoStream";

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
const render = (photos: ReturnType<typeof photo>[]) =>
  renderToStaticMarkup(createElement(PhotoStream, { photos, more: "https://www.flickr.com/photos/76783207@N05" }));

describe("photography page", () => {
  it("writes the month a photo was taken from the date string", () => {
    expect([takenLabel("2026-05-21"), takenLabel("2013-12-31"), takenLabel("2024-01-01")]).toEqual(["May 2026", "Dec 2013", "Jan 2024"]);
  });

  it("holds each photo's shape before its file arrives, and opens it on Flickr in a new tab", () => {
    const html = render([photo("1", 135, 240, "City of Angels"), photo("2", 240, 180)]);
    expect(html).toContain('<a href="https://www.flickr.com/photos/76783207@N05/1/" target="_blank" rel="noreferrer" style="aspect-ratio:135 / 240">');
    expect(html).toContain('alt="City of Angels"');
    expect(html).toContain('alt="Photo taken May 2026"');
    expect(css).toMatch(/\.photos a\s*{[^}]*background: var\(--color-seam\);/);
  });

  it("says so in words when the stream is empty, and still links to Flickr", () => {
    const html = render([]);
    expect(html).toContain("No photos on the roll right now.");
    expect(html).not.toContain("<ol");
    expect(html).toMatch(/<a href="https:\/\/www\.flickr\.com\/photos\/76783207@N05" target="_blank" rel="noreferrer" class="btn">More on Flickr<\/a>/);
  });

  it("sets every photo to the same width in one column, centered on columns 3 to 10 from 700px, with a set gutter", () => {
    const own = css.slice(css.indexOf("==== Photography ===="), css.indexOf("==== Case study blocks ===="));
    expect(own).toMatch(/\.photos\s*{[^}]*flex-direction: column;[^}]*gap: 24px;/);
    expect(own.slice(own.indexOf("@media (min-width: 700px)"))).toMatch(/\.photography > \*\s*{\s*margin-inline: calc\(var\(--col\) \* 2\);/);
    expect(own).not.toMatch(/data-shape|data-side|grid-column/);
    expect(render([photo("1", 135, 240), photo("2", 240, 180)])).not.toMatch(/data-shape|figcaption/);
  });
});
