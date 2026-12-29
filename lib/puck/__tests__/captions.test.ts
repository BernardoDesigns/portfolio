import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Caption } from "../../../components/blocks/Caption";
import { Embed } from "../../../components/blocks/Embed";
import { Image } from "../../../components/blocks/Image";
import { Video } from "../../../components/blocks/Video";
import type { CaseStudy } from "../../content/schema";
import { puckConfig } from "../config";
import { fromEditorData, toEditorData } from "../editor-data";
import { NEW_BLOCKS } from "../new-blocks";

/**
 * Every caption is taken the slide show's way (Bernardo, Dec 29, 2026): typed under the block once it has its file, with
 * a placeholder that is only ever on the canvas, hidden on the page while empty, and centered.
 */
const html = (node: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(node);
const field = createElement("span", { "data-field": "" });
const image = { src: "https://example.com/a.png", alt: "", width: 800, height: 600 };
const css = readFileSync(path.join(__dirname, "../../../app/globals.css"), "utf8").replace(/\s+/g, " ");

describe("captions typed in place", () => {
  it("is on the page only when it says something", () => {
    expect(html(createElement(Caption, { caption: "Words" }))).toBe("<figcaption>Words</figcaption>");
    for (const caption of [undefined, "", "   "]) expect(html(createElement(Caption, { caption }))).toBe("");
  });

  it("is the field on the canvas once the block has its file, and not before", () => {
    expect(html(createElement(Caption, { caption: field, editing: true }))).toBe('<figcaption><span data-field=""></span></figcaption>');
    expect(html(createElement(Caption, { caption: field, editing: true, filled: false }))).toBe("");
    expect(html(createElement(Caption, { caption: undefined, editing: true }))).toBe("");
  });

  it("an image shows the field only once it is uploaded", () => {
    const props = { id: "i", size: "inline" as const, caption: field, puck: { isEditing: true } };
    expect(html(createElement(Image, { ...props, image }))).toContain("<figcaption>");
    expect(html(createElement(Image, { ...props, image: { ...image, src: "" } }))).not.toContain("<figcaption>");
    expect(html(createElement(Image, { id: "i", size: "inline", image, caption: "" }))).not.toContain("<figcaption>");
  });

  it("a video and an embed show the field only once they have their link", () => {
    const poster = { src: "https://example.com/p.png", width: 1280, height: 720 };
    expect(html(createElement(Video, { videoId: "1", mode: "player", poster, caption: field, editing: true }))).toContain("<figcaption>");
    expect(html(createElement(Video, { videoId: "", mode: "player", poster: { ...poster, src: "" }, caption: field, editing: true }))).not.toContain("<figcaption>");
    // The player is named by the caption's words, never by the field.
    expect(html(createElement(Video, { videoId: "1", mode: "player", poster, caption: field, editing: true }))).not.toContain("[object");
    expect(html(createElement(Embed, { src: "https://embed.figma.com/x", title: "", aspect: 1.5, caption: field, editing: true }))).toContain("<figcaption>");
    expect(html(createElement(Embed, { src: "", title: "", aspect: 1.5, caption: field, editing: true }))).not.toContain("<figcaption>");
    expect(html(createElement(Embed, { src: "https://embed.figma.com/x", title: "", aspect: 1.5, caption: " " }))).not.toContain("<figcaption>");
  });

  it("is one field for every block that has a caption, with the same placeholder", () => {
    const { Image: img, Video: video, Embed: embed, SlideShow: show } = puckConfig.components;
    const slide = (show.fields!.slides as { arrayFields: { caption: unknown } }).arrayFields.caption;
    for (const caption of [img.fields!.caption, video.fields!.caption, embed.fields!.caption, slide]) {
      expect(caption).toEqual({ type: "text", contentEditable: true, placeholder: "Add caption here (optional)" });
    }
  });

  it("opens every captioned block with a caption to type in, and saves an empty one as no caption at all", () => {
    const block = (type: string, props: object) => ({ type, props: { id: type, ...props } });
    const study = {
      root: { props: { title: "T", summary: { type: "doc", content: [{ type: "paragraph" }] } } },
      content: [block("Image", { image, size: "inline" }), block("Video", { caption: "Kept" }), block("SlideShow", { slides: [{ image }] })],
      zones: { z: [block("Embed", { url: "" })] },
    } as unknown as CaseStudy;
    const open = toEditorData(study);
    expect((open.content[0].props as { caption?: string }).caption).toBe("");
    expect((open.content[1].props as { caption?: string }).caption).toBe("Kept");
    expect(open.content[2].props).not.toHaveProperty("caption");
    expect((open.zones!.z[0].props as { caption?: string }).caption).toBe("");

    (open.content[1].props as { caption?: string }).caption = "  Typed   here ";
    const saved = fromEditorData("s", open) as CaseStudy;
    expect(saved.content[0].props).not.toHaveProperty("caption");
    expect((saved.content[1].props as { caption?: string }).caption).toBe("Typed here");
    expect(saved.zones!.z[0].props).not.toHaveProperty("caption");
    // A slide's caption is its slide's, and is left as it is.
    expect(saved.content[2].props).toEqual(study.content[2].props);
  });

  it("starts a new image, video and embed with a caption to type in", () => {
    for (const type of ["Image", "Video", "Embed"] as const) expect(NEW_BLOCKS[type].caption).toBe("");
  });

  it("is centered under an image, a video, an embed and a slide", () => {
    expect(css).toMatch(/\.block-image figcaption, \.video figcaption, \.embed figcaption \{ text-align: center; text-wrap: balance; \}/);
    expect(css).toMatch(/\.slide-captions \{[^}]*text-align: center;/);
  });

  it("has no second place to type it: Settings and the image tools hold none", () => {
    const settings = readFileSync(path.join(__dirname, "../settings.tsx"), "utf8");
    expect(settings).not.toMatch(/data-field="caption"/);
    expect(readFileSync(path.join(__dirname, "../../../components/editor/tools.tsx"), "utf8")).not.toContain('"Caption"');
  });
});
