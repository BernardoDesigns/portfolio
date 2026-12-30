import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ImageRow, imageName, smallCopy } from "../image-rows";

const image = { src: "/media/a-study/0123456789abcdef01234567.webp", alt: "A board", width: 2400, height: 1500, name: "board.png" };
const row = (props: Partial<Parameters<typeof ImageRow>[0]> = {}) =>
  renderToStaticMarkup(createElement("ol", null, createElement(ImageRow, { value: image, what: "image 1", open: false, onToggle: () => {}, onChange: () => {}, onRemove: () => {}, ...props })));

describe("an image's row in a block's settings (docs/specs/image-rows.md)", () => {
  it("names an image by its file name, or by the last part of where it is stored", () => {
    expect(imageName(image)).toBe("board.png");
    expect(imageName({ ...image, name: undefined })).toBe("0123456789abcdef01234567.webp");
  });

  it("shows the narrowest copy already made, and the file itself when there are none", () => {
    expect(smallCopy(image)).toBe("/media/a-study/0123456789abcdef01234567-640.webp");
    expect(smallCopy({ ...image, src: "/media/a-study/0123456789abcdef01234567-anim.webp" })).toBe("/media/a-study/0123456789abcdef01234567-anim-still.webp");
    expect(smallCopy({ ...image, width: 500 })).toBe(image.src);
    expect(smallCopy({ ...image, src: "https://example.com/a.png" })).toBe("https://example.com/a.png");
    expect(smallCopy({ ...image, width: 0 })).toBe(image.src);
  });

  it("closed: a small picture, the name that opens it, and a plain x that is not the pill button", () => {
    const html = row();
    expect(html).toContain('class="editor-row-thumb"');
    expect(html).toMatch(/<button type="button" class="editor-row-open" aria-expanded="false">/);
    expect(html).toMatch(/<button type="button" class="editor-row-x" aria-label="Remove board.png">/);
    expect(html).not.toContain("editor-btn");
    expect(html).not.toContain("editor-row-more");
    expect(html).not.toContain("Replace file");
  });

  it("open: Replace file with the file's size, and the alt text named for its image", () => {
    const html = row({ open: true });
    expect(html).toMatch(/aria-expanded="true"/);
    expect(html).toContain("Replace file");
    expect(html).toContain("2400 × 1500");
    expect(html).toContain('aria-label="Alt text for image 1 (optional)"');
    expect(html).toContain('value="A board"');
  });

  it("an empty seat says so after its name, offers Choose file, and says what Publish asks only where it does", () => {
    const empty = { src: "", alt: "", width: 1200, height: 800 };
    const needed = row({ value: empty, seat: "After", what: "the after image", needed: true });
    expect(needed).toContain("After · No image");
    expect(needed).toContain("Choose file");
    expect(needed).toContain('aria-label="Choose file for the after image"');
    expect(needed).toContain("Publish asks for this image.");
    expect(needed).not.toContain("editor-row-x");
    const poster = row({ value: undefined, seat: "Poster", what: "the poster" });
    expect(poster).toContain("Poster · No image");
    expect(poster).not.toContain("Publish asks");
  });
});
