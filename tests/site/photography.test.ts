import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { photoShape, PhotoStream, takenLabel } from "@/components/PhotoStream";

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
  it("sorts a photo into tall, square or wide by its shape", () => {
    expect([photoShape({ width: 135, height: 240 }), photoShape({ width: 240, height: 227 }), photoShape({ width: 240, height: 180 })]).toEqual(["tall", "square", "wide"]);
  });

  it("writes the month a photo was taken from the date string", () => {
    expect([takenLabel("2026-05-21"), takenLabel("2013-12-31"), takenLabel("2024-01-01")]).toEqual(["May 2026", "Dec 2013", "Jan 2024"]);
  });

  it("trades sides within a shape, in feed order", () => {
    const html = render([photo("1", 135, 240), photo("2", 240, 180), photo("3", 240, 160), photo("4", 180, 240), photo("5", 240, 240)]);
    expect([...html.matchAll(/style="grid-row:(\d)"/g)].map((m) => m[1])).toEqual(["1", "2", "3", "4", "5"]);
    expect([...html.matchAll(/data-shape="(\w+)" data-side="(\w+)"/g)].map((m) => `${m[1]} ${m[2]}`)).toEqual(["tall left", "wide left", "wide right", "tall right", "square left"]);
  });

  it("holds each photo's shape before its file arrives, and opens it on Flickr in a new tab", () => {
    const html = render([photo("1", 135, 240, "City of Angels"), photo("2", 240, 180)]);
    expect(html).toContain('<a href="https://www.flickr.com/photos/76783207@N05/1/" target="_blank" rel="noreferrer" style="aspect-ratio:135 / 240">');
    expect(html).toContain('alt="City of Angels"');
    expect(html).toContain('alt="Photo taken May 2026"');
    expect(html).toContain('<time dateTime="2026-05">May 2026</time><span>City of Angels</span>');
    expect(css).toMatch(/\.photos a\s*{[^}]*background: var\(--color-seam\);/);
  });

  it("says so in words when the stream is empty, and still links to Flickr", () => {
    const html = render([]);
    expect(html).toContain("No photos on the roll right now.");
    expect(html).not.toContain("<ol");
    expect(html).toMatch(/<a href="https:\/\/www\.flickr\.com\/photos\/76783207@N05" target="_blank" rel="noreferrer" class="btn">More on Flickr<\/a>/);
  });

  it("puts tall photos on 4 columns, square on 6 and wide on 10 from 700px, and stacks them on the left edge under it", () => {
    const wide = css.slice(css.indexOf("==== Photography ===="), css.indexOf("==== Case study blocks ===="));
    const from700 = wide.slice(wide.indexOf("@media (min-width: 700px)"));
    expect(from700).toMatch(/\[data-shape="tall"\]\s*{\s*grid-column: 2 \/ span 4;/);
    expect(from700).toMatch(/\[data-shape="tall"\]\[data-side="right"\]\s*{\s*grid-column: 7 \/ span 4;/);
    expect(from700).toMatch(/\[data-shape="square"\]\s*{\s*grid-column: 4 \/ span 6;/);
    expect(from700).toMatch(/\[data-shape="wide"\]\s*{\s*grid-column: 1 \/ span 10;/);
    expect(from700).toMatch(/\[data-shape="wide"\]\[data-side="right"\]\s*{\s*grid-column: 3 \/ span 10;/);
    expect(wide.slice(0, wide.indexOf("@media"))).toMatch(/\[data-shape="tall"\]\s*{\s*grid-column: 1 \/ span 9;/);
  });
});
