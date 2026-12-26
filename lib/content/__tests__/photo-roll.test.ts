import { describe, expect, it } from "vitest";
import { mediaFamily } from "../../media/names";
import { cleanPhotography, cleanPhotos, photographyIn, withPhotography } from "../../stores/types";
import { PER_PAGE, PHOTOS_MAX, pageHref, pageOf, pagesOf, photoFile, photoMedia } from "../photo-roll";
import { parseSiteSettings } from "../site";

const file = (letter: string) => `${letter.repeat(24)}.webp`;
const photo = (letter: string, more: object = {}) => ({ src: `/media/photography/${file(letter)}`, alt: "", width: 2000, height: 1500, ...more });

describe("the photography page's own photos", () => {
  it("cuts the roll into pages of twelve, the first at the page's own address", () => {
    expect(PER_PAGE).toBe(12);
    expect([0, 1, 12, 13, 24, 25].map(pagesOf)).toEqual([1, 1, 1, 2, 2, 3]);
    const roll = Array.from({ length: 14 }, (_, i) => i + 1);
    expect(pageOf(roll, 1)).toEqual(roll.slice(0, 12));
    expect(pageOf(roll, 2)).toEqual([13, 14]);
    expect(pageOf(roll, 3)).toEqual([]);
    expect([0, 1, 2, 9].map(pageHref)).toEqual(["/photography", "/photography", "/photography/2", "/photography/9"]);
  });

  it("knows its own uploads from any other address", () => {
    expect(photoFile(`/media/photography/${file("a")}`)).toBe(file("a"));
    for (const src of [`/media/other/${file("a")}`, `/media/photography/x/${file("a")}`, `https://live.staticflickr.com/1/2.jpg`]) expect(photoFile(src)).toBeNull();
  });

  it("lists every file publish copies: each upload with its AVIF and its smaller copies, once", () => {
    const names = photoMedia([photo("a"), photo("b", { width: 800 }), photo("a")]);
    expect(names).toEqual([...mediaFamily(file("a"), 2000), ...mediaFamily(file("b"), 800)]);
    expect(names).toContain(file("a").replace(".webp", ".avif"));
    expect(photoMedia([])).toEqual([]);
  });

  it("keeps a photo's address, size, words and name, tidied, and one of each file", () => {
    const kept = cleanPhotos([photo("a", { alt: "  A  wall ", name: " street.jpg " }), photo("b", { alt: "x".repeat(400) }), photo("a"), { ...photo("c"), alt: undefined, more: 1 }]);
    expect(kept).toEqual([photo("a", { alt: "A wall", name: "street.jpg" }), photo("b", { alt: "x".repeat(300) }), photo("c")]);
  });

  it.each([
    ["not a list", {}],
    ["another page's upload", [photo("a", { src: `/media/sample-field-notes/${file("a")}` })]],
    ["a file from elsewhere", [photo("a", { src: "https://example.com/a.webp" })]],
    ["a smaller copy as the photo", [photo("a", { src: `/media/photography/${"a".repeat(24)}-640.webp` })]],
    ["no size", [{ src: photo("a").src, alt: "" }]],
    ["a size that is no whole number", [photo("a", { width: 10.5 })]],
    ["alt that is no text", [photo("a", { alt: 3 })]],
    ["more than the roll holds", Array.from({ length: PHOTOS_MAX + 1 }, () => photo("a"))],
  ])("refuses %s", (_, raw) => {
    expect(() => cleanPhotos(raw)).toThrow();
  });

  it("is kept in site.json beside the page's words, and an empty roll is still the page's own", () => {
    expect(cleanPhotography({ photos: [] })).toEqual({ photos: [] });
    const text = withPhotography(withPhotography(null, { heading: "On film" }), { photos: [photo("a", { name: "a.jpg" })] });
    expect(photographyIn(text)).toEqual({ heading: "On film", photos: [photo("a", { name: "a.jpg" })] });
    expect(photographyIn(withPhotography(text, { sentence: "Hi." })).photos).toHaveLength(1);
    expect(photographyIn(withPhotography(text, { photos: [] })).photos).toEqual([]);
    const parse = (raw: unknown) => parseSiteSettings(raw, { source: "test", publicSlugs: [] });
    expect(parse(JSON.parse(text)).photography?.photos).toEqual([photo("a", { name: "a.jpg" })]);
    const bad = JSON.parse(text);
    bad.photography.photos[0].src = "/media/elsewhere/a.webp";
    expect(() => parse(bad)).toThrow();
  });
});
