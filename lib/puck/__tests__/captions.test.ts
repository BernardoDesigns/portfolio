import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Caption, captionWords } from "../../../components/blocks/Caption";
import { Embed } from "../../../components/blocks/Embed";
import { Image } from "../../../components/blocks/Image";
import { SlideShow } from "../../../components/blocks/SlideShow";
import { Video } from "../../../components/blocks/Video";
import { caseStudyDraftSchema, type CaseStudy } from "../../content/schema";
import { captionField, editorConfig, puckConfig } from "../config";
import { captionFromHtml, captionToHtml, fromEditorData, toEditorData } from "../editor-data";
import { CAPTION_MARKS } from "../text-mode";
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

  it("is one field for every block that has a caption: rich text typed in place, with marks and links and nothing a caption can't hold", () => {
    const { Image: img, Video: video, Embed: embed, SlideShow: show } = editorConfig.components;
    const slide = (show.fields!.slides as { arrayFields: { caption: unknown } }).arrayFields.caption;
    for (const caption of [img.fields!.caption, video.fields!.caption, embed.fields!.caption, slide]) {
      expect(caption).toBe(captionField);
    }
    expect(captionField).toMatchObject({ type: "richtext", contentEditable: true });
    for (const off of ["heading", "bulletList", "orderedList", "listItem", "blockquote", "code", "codeBlock", "horizontalRule", "strike", "textAlign", "link"] as const) {
      expect(captionField.options[off]).toBe(false);
    }
    // Bold, italic and underline are Puck's own; the link is ours, the one that ends where its words end.
    expect(captionField.options).not.toHaveProperty("bold");
    expect(captionField.options).not.toHaveProperty("italic");
    expect(captionField.options).not.toHaveProperty("underline");
    expect(captionField.tiptap.extensions.map((extension) => extension.name)).toEqual(["link"]);
    // The hint is the stylesheet's, so the field's name for a screen reader is set where the field is made.
    expect(readFileSync("lib/puck/rich-extensions.ts", "utf8")).toMatch(/setAttribute\("aria-label", "Caption \(optional\)"\)/);
    // The public page's config holds no field of Puck's for a caption: its Render would run the field's transform on it.
    const publicSlide = (puckConfig.components.SlideShow.fields!.slides as { arrayFields: { caption: { type: string } } }).arrayFields.caption;
    for (const caption of [puckConfig.components.Image.fields!.caption, puckConfig.components.Video.fields!.caption, puckConfig.components.Embed.fields!.caption, publicSlide]) {
      expect((caption as { type: string }).type).toBe("custom");
    }
    expect(CAPTION_MARKS).toEqual(["bold", "italic", "underline", "link", "clear"]);
    // The placeholder is the stylesheet's, on the canvas's field only.
    expect(css).toMatch(/:is\(figcaption, \.slide-captions\) \.tiptap\.ProseMirror\[contenteditable\] > p:only-child:has\(> br\.ProseMirror-trailingBreak:only-child\)::before \{ content: "Add caption here \(optional\)";/);
  });

  it("draws rich text as its words, marks and links, a link in another tab, one line under another", () => {
    const text = (words: string, ...marks: object[]) => ({ type: "text", text: words, ...(marks.length ? { marks } : {}) });
    const link = { type: "link", attrs: { href: "https://example.com/a" } };
    const doc = { type: "doc", content: [{ type: "paragraph", content: [text("See "), text("the study", { type: "bold" }, link), text(" here")] }, { type: "paragraph" }, { type: "paragraph", content: [text("Second", { type: "italic" }, { type: "underline" }), { type: "hardBreak" }, text("line", { type: "mystery" })] }] } as never;
    expect(html(createElement(Caption, { caption: doc }))).toBe(
      '<figcaption>See <a href="https://example.com/a" target="_blank" rel="noreferrer"><strong>the study</strong></a> here <br/><em><u>Second</u></em> <br/>line</figcaption>',
    );
    // Bold and italic are drawn on the page as the field draws them on the canvas, where Puck wraps it in .rich-text.
    expect(css).toMatch(/:is\(\.case-study figcaption, \.slide-captions\) strong \{ font-weight: 600; \}/);
    expect(css).toMatch(/:is\(\.case-study figcaption, \.slide-captions\) em \{ font-family: var\(--font-archivo-italic\); font-style: italic; \}/);
    // A non-breaking space typed on purpose stays one; ordinary runs of spaces are one space.
    expect(captionFromHtml("<p> A\u00a0b   c </p>")).toBe("A\u00a0b c");
    // A link with a bold word in it is one link. A break at a line's end is not drawn. An email link opens no tab.
    const mixed = { type: "doc", content: [{ type: "paragraph", content: [text("the ", link), text("big", { type: "bold" }, link), text(" study", link), { type: "hardBreak" }] }, { type: "paragraph", content: [text("Write", { type: "link", attrs: { href: "mailto:someone@example.com" } })] }] } as never;
    expect(html(createElement(Caption, { caption: mixed }))).toBe(
      '<figcaption><a href="https://example.com/a" target="_blank" rel="noreferrer">the <strong>big</strong> study</a> <br/><a href="mailto:someone@example.com">Write</a></figcaption>',
    );
    expect(captionWords(doc)).toBe("See the study here Second line");
    // One of this site's own pages opens in another tab too: a caption's link never takes the reader off the study.
    const own = { type: "doc", content: [{ type: "paragraph", content: [text("Work", { type: "link", attrs: { href: "/work" } })] }] } as never;
    expect(html(createElement(Caption, { caption: own }))).toBe('<figcaption><a href="/work" target="_blank" rel="noreferrer">Work</a></figcaption>');
    // Rich text with no words is no caption.
    expect(html(createElement(Caption, { caption: { type: "doc", content: [{ type: "paragraph" }] } as never }))).toBe("");
    // The blocks take it as they take words: an image names its link by it, a slide show draws it under its slide.
    expect(html(createElement(Image, { id: "i", size: "inline", image, caption: doc }))).toContain("<figcaption>See <a ");
    const show = html(createElement(SlideShow, { slides: [{ image, caption: doc }, { image, caption: "Plain" }, { image, caption: { type: "doc", content: [{ type: "paragraph" }] } as never }] }));
    expect(show).toContain('See <a href="https://example.com/a" target="_blank" rel="noreferrer"><strong>the study</strong></a> here');
    expect(show).toContain(">Plain</p>");
  });

  it("stores plain words as a string, as before, and rich text only where a mark or a second line was made", () => {
    expect(captionToHtml("Tom & <Jerry>")).toBe("<p>Tom &amp; &lt;Jerry&gt;</p>");
    expect(captionToHtml("  ")).toBe("");
    expect(captionFromHtml("<p>Tom &amp; &lt;Jerry&gt;</p>")).toBe("Tom & <Jerry>");
    expect(captionFromHtml("<p>  Typed   here </p><p></p>")).toBe("Typed here");
    for (const empty of ["", "<p></p>", "<p> </p><p><br></p>"]) expect(captionFromHtml(empty)).toBeUndefined();
    const rich = captionFromHtml('<p>See <strong>this</strong> <a href="https://example.com/a" target="_blank" class="x">link</a></p><p></p><p>Next</p>');
    expect(rich).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "See " }, { type: "text", text: "this", marks: [{ type: "bold" }] }, { type: "text", text: " " }, { type: "text", text: "link", marks: [{ type: "link", attrs: { href: "https://example.com/a" } }] }] },
        { type: "paragraph", content: [{ type: "text", text: "Next" }] },
      ],
    });
    // And back to the same HTML the field reads, so a caption opened and left alone is saved as it was.
    expect(captionFromHtml(captionToHtml(rich))).toEqual(rich);
    // Not a string: left for the schema to refuse.
    expect(captionFromHtml(7)).toBe(7);
  });

  it("the schema takes words or lines of text, and refuses a heading or a list in a caption, and an unsafe link", () => {
    const study = (caption: unknown) => ({
      schemaVersion: 4,
      slug: "s",
      updatedAt: "2026-12-30T00:00:00.000Z",
      root: { props: { title: "T", client: "C", role: "R", year: 2026, summary: { type: "doc", content: [{ type: "paragraph" }] }, tags: [], order: 1, hidden: false, seo: { title: "", description: "", ogImage: { src: "", alt: "", width: 1, height: 1 } } } },
      content: [{ type: "Embed", props: { id: "e", url: "", aspect: 1.5, caption } }, { type: "SlideShow", props: { id: "s", slides: [{ image: { src: "", alt: "", width: 1, height: 1 }, caption }] } }],
      zones: {},
    });
    const line = (...content: object[]) => ({ type: "doc", content: [{ type: "paragraph", content }] });
    const ok = (caption: unknown) => caseStudyDraftSchema.safeParse(study(caption)).success;
    // The fixture itself is a valid draft, or the refusals below would prove nothing.
    expect(caseStudyDraftSchema.safeParse(study("Words")).error?.issues ?? []).toEqual([]);
    expect(ok(line({ type: "text", text: "a", marks: [{ type: "link", attrs: { href: "https://example.com" } }] }))).toBe(true);
    expect(ok(line({ type: "text", text: "a", marks: [{ type: "link", attrs: { href: "javascript:alert(1)" } }] }))).toBe(false);
    expect(ok({ type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "a" }] }] })).toBe(false);
    expect(ok({ type: "doc", content: [{ type: "bulletList", content: [{ type: "listItem", content: [{ type: "paragraph", content: [{ type: "text", text: "a" }] }] }] }] })).toBe(false);
    expect(ok(7)).toBe(false);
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
    // Its words as the HTML the field reads.
    expect((open.content[1].props as { caption?: string }).caption).toBe("<p>Kept</p>");
    expect(open.content[2].props).not.toHaveProperty("caption");
    expect((open.zones!.z[0].props as { caption?: string }).caption).toBe("");

    (open.content[1].props as { caption?: string }).caption = "  Typed here ";
    const saved = fromEditorData("s", open) as CaseStudy;
    expect(saved.content[0].props).not.toHaveProperty("caption");
    expect((saved.content[1].props as { caption?: string }).caption).toBe("Typed here");
    expect(saved.zones!.z[0].props).not.toHaveProperty("caption");
    // A slide with no caption of its own is left as it is.
    expect(saved.content[2].props).toEqual(study.content[2].props);
  });

  it("a slide's caption opens as the field's HTML too, and an emptied one stays an empty string so its field comes back", () => {
    const study = {
      root: { props: { title: "T", summary: { type: "doc", content: [{ type: "paragraph" }] } } },
      content: [{ type: "SlideShow", props: { id: "s", slides: [{ image, caption: "One" }, { image, caption: "" }, { image }] } }],
      zones: {},
    } as unknown as CaseStudy;
    const open = toEditorData(study);
    const slides = (open.content[0].props as { slides: { caption?: string }[] }).slides;
    expect(slides.map((slide) => slide.caption)).toEqual(["<p>One</p>", "", undefined]);
    slides[0].caption = "<p></p>";
    slides[1].caption = "<p><em>Two</em></p>";
    const saved = (fromEditorData("s", open) as CaseStudy).content[0].props as { slides: { caption?: unknown }[] };
    expect(saved.slides[0].caption).toBe("");
    expect(saved.slides[1].caption).toEqual({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Two", marks: [{ type: "italic" }] }] }] });
    expect(saved.slides[2]).not.toHaveProperty("caption");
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
