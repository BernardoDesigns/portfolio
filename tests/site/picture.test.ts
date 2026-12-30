import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BeforeAfter } from "../../components/blocks/BeforeAfter";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { Image } from "../../components/blocks/Image";
import { Picture, sizesFor } from "../../components/blocks/Picture";

const HASH = "0123456789abcdef01234567";
const upload = { src: `/media/atlas/${HASH}.webp`, alt: "Alt", width: 2560, height: 1440 };
const web = { src: "https://example.com/a.png", alt: "Alt", width: 1200, height: 800 };
const html = (node: ReturnType<typeof createElement>) => renderToStaticMarkup(node);

describe("sizesFor", () => {
  it("asks for the block's share of the window from 768px, capped at its share of the 1280px frame, and the whole window under it", () => {
    expect(sizesFor(12)).toBe("(min-width: 768px) min(100vw, 1280px), 100vw");
    expect(sizesFor(8)).toBe("(min-width: 768px) min(66.67vw, 853px), 100vw");
    expect(sizesFor(6)).toBe("(min-width: 768px) min(50vw, 640px), 100vw");
    expect(sizesFor(1)).toBe("(min-width: 768px) min(8.33vw, 107px), 100vw");
  });

  it("asks for the whole window at every width for an edge to edge block, times its zoom", () => {
    expect(sizesFor(12, 1, true)).toBe("100vw");
    expect(sizesFor(12, 1.5, true)).toBe("150vw");
  });

  it("marks an edge to edge image's figure and gives its picture the window", () => {
    const out = html(createElement(Image, { id: "i", image: upload, size: "inline", placement: { start: 1, span: 12, edge: true } }));
    expect(out).toContain('data-start="1" data-span="12" data-edge=""');
    expect(out).toContain('sizes="100vw"');
    expect(html(createElement(Image, { id: "i", image: upload, size: "inline", placement: { start: 1, span: 12 } }))).not.toContain("data-edge");
  });

  it("keeps a span inside the 12 columns", () => {
    expect(sizesFor(0)).toBe(sizesFor(1));
    expect(sizesFor(20)).toBe(sizesFor(12));
  });
});

describe("Picture", () => {
  it("plays an animation from its WebP at every width it has, with no AVIF, and gives its first frame to a visitor who asked for less motion", () => {
    const out = html(createElement(Picture, { ...upload, src: `/media/atlas/${HASH}-anim.webp`, width: 1200, height: 800, sizes: sizesFor(8) }));
    expect(out).toBe(
      `<picture><source media="(prefers-reduced-motion: reduce)" srcSet="/media/atlas/${HASH}-anim-still.webp"/>` +
        `<img src="/media/atlas/${HASH}-anim.webp" srcSet="/media/atlas/${HASH}-anim-640.webp 640w, /media/atlas/${HASH}-anim-1024.webp 1024w, /media/atlas/${HASH}-anim.webp 1200w" ` +
        `sizes="${sizesFor(8)}" alt="Alt" width="1200" height="800" loading="lazy" decoding="async"/></picture>`,
    );
    expect(out).not.toContain("avif");
  });

  it("gives an upload AVIF first and WebP in the img, every width it has, and no box of its own", () => {
    const out = html(createElement(Picture, { ...upload, sizes: sizesFor(8) }));
    expect(out).toMatch(/^<picture><source type="image\/avif" srcSet="[^"]+" sizes="[^"]+"\/><img [^>]+\/><\/picture>$/);
    for (const w of [640, 1024, 1600]) {
      expect(out).toContain(`/media/atlas/${HASH}-${w}.avif ${w}w`);
      expect(out).toContain(`/media/atlas/${HASH}-${w}.webp ${w}w`);
    }
    expect(out).toContain(`/media/atlas/${HASH}.avif 2560w`);
    expect(out).toContain(`src="${upload.src}"`);
    expect(out).toContain(`${upload.src} 2560w`);
    expect(out).toContain('width="2560" height="1440" loading="lazy" decoding="async"');
  });

  it("leaves a web address, a sample or an unknown width as the plain img", () => {
    expect(html(createElement(Picture, { ...web, sizes: "100vw" }))).toBe(
      '<img src="https://example.com/a.png" alt="Alt" width="1200" height="800" loading="lazy" decoding="async"/>',
    );
    expect(html(createElement(Picture, { ...upload, src: "/samples/a.png", sizes: "100vw" }))).not.toContain("<picture");
    expect(html(createElement(Picture, { ...upload, width: 0, sizes: "100vw" }))).not.toContain("<picture");
  });

  it("loads an eager one first and never lazily", () => {
    const out = html(createElement(Picture, { ...upload, sizes: "100vw", eager: true }));
    expect(out).toContain('fetchPriority="high"');
    expect(out).not.toContain("loading=");
  });
});

describe("where it is used", () => {
  it("sizes an Image by its placement, else by its preset", () => {
    expect(html(createElement(Image, { id: "i", image: upload, size: "inline" }))).toContain(`sizes="${sizesFor(8)}"`);
    expect(html(createElement(Image, { id: "i", image: upload, size: "inline", placement: { start: 1, span: 6 } }))).toContain(
      `sizes="${sizesFor(6)}"`,
    );
  });

  it("gives both before and after images a picture", () => {
    const out = html(
      createElement(BeforeAfter, { id: "b", before: upload, after: upload, labels: { before: "", after: "" }, startPosition: 50 }),
    );
    expect(out.match(/<picture>/g)).toHaveLength(2);
  });

});
