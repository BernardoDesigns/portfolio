import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { renderRichText, type RichTextDoc } from "../rich-text";

const text = (value: string, marks?: { type: string; attrs?: Record<string, unknown> }[]) => ({ type: "text", text: value, marks });
const para = (...content: object[]) => ({ type: "paragraph", content });
const html = (doc: object) => renderToStaticMarkup(createElement(Fragment, null, renderRichText(doc as RichTextDoc)));

describe("renderRichText", () => {
  it("renders every allowed node and mark as bare HTML", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "heading", attrs: { level: 2 }, content: [text("Two")] },
        { type: "heading", attrs: { level: 3 }, content: [text("Three")] },
        { type: "heading", attrs: { level: 4 }, content: [text("Four")] },
        para(
          text("a "),
          text("bold", [{ type: "bold" }]),
          text(" "),
          text("italic", [{ type: "italic" }]),
          text(" "),
          text("code", [{ type: "code" }]),
          text(" "),
          text("link", [{ type: "link", attrs: { href: "https://example.com/" } }]),
          { type: "hardBreak" },
          text("after"),
        ),
        { type: "bulletList", content: [{ type: "listItem", content: [para(text("dot"))] }] },
        { type: "orderedList", content: [{ type: "listItem", content: [para(text("one"))] }] },
        { type: "blockquote", content: [para(text("quoted"))] },
      ],
    };

    expect(html(doc)).toBe(
      "<h2>Two</h2><h3>Three</h3><h4>Four</h4>" +
        '<p>a <strong>bold</strong> <em>italic</em> <code>code</code> <a href="https://example.com/" target="_blank" rel="noreferrer">link</a><br/>after</p>' +
        "<ul><li><p>dot</p></li></ul><ol><li><p>one</p></li></ol><blockquote><p>quoted</p></blockquote>",
    );
  });

  it("underlines (Bernardo, Dec 29, 2026)", () => {
    expect(html({ type: "doc", content: [para(text("lined", [{ type: "underline" }]))] })).toBe("<p><u>lined</u></p>");
  });

  it("keeps the text of a mark it does not know", () => {
    expect(html({ type: "doc", content: [para(text("kept", [{ type: "strike" }]))] })).toBe("<p>kept</p>");
  });

  // The emoji picker (docs/specs/emoji-picker.md) writes plain characters: the page draws them as they are, joined ones
  // and marked ones too.
  it("draws an emoji as the plain character it is", () => {
    expect(html({ type: "doc", content: [para(text("Launch day🚀✅ "), text("👩‍💻", [{ type: "bold" }]))] })).toBe("<p>Launch day🚀✅ <strong>👩‍💻</strong></p>");
  });

  it("escapes text, since rich text is JSON and never HTML", () => {
    expect(html({ type: "doc", content: [para(text("<b>not bold</b>"))] })).toBe("<p>&lt;b&gt;not bold&lt;/b&gt;</p>");
  });
});
