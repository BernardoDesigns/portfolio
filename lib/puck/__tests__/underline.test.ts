import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ElementTools } from "../../../components/editor/tools";
import { placementOnRead, startingPlacement } from "../../content/layout";
import { editorConfig } from "../config";
import { NEW_BLOCKS } from "../new-blocks";
import { fromHtml, toHtml } from "../rich-text-html";
import { RICH_MARKS } from "../text-mode";

/** Bernardo, Dec 29, 2026: an underline in the text formatting menu, and new text blocks as wide as his studies' text. */
describe("underline", () => {
  const doc = { type: "doc" as const, content: [{ type: "paragraph" as const, content: [{ type: "text" as const, text: "lined", marks: [{ type: "underline" }] }] }] };

  it("is a mark the stored text keeps through the editor and back", () => {
    const html = toHtml(doc as never);
    expect(html).toBe("<p><u>lined</u></p>");
    expect(fromHtml(html)).toEqual(doc);
  });

  it("is a tool in the text menu, between Italic and Link, named for a screen reader and pressed where the caret is underlined", () => {
    expect(RICH_MARKS.slice(RICH_MARKS.indexOf("italic"), RICH_MARKS.indexOf("link") + 1)).toEqual(["italic", "underline", "link"]);
    const menu = renderToStaticMarkup(createElement(ElementTools, { mode: "text", marks: RICH_MARKS, activeMarks: ["underline"], onAction: () => {} }));
    const buttons = [...menu.matchAll(/<button[^>]*>/g)].map((match) => match[0]);
    const italic = buttons.findIndex((button) => button.includes('aria-label="Italic"'));
    expect(italic).toBeGreaterThan(-1);
    expect(buttons[italic + 1]).toContain('aria-label="Underline"');
    expect(buttons[italic + 1]).toContain('aria-pressed="true"');
    expect(buttons[italic]).not.toContain('aria-pressed="true"');
  });

  it("is not switched off in Puck's own editor", () => {
    const field = editorConfig.components.RichText.fields!.doc as { type: string; options?: Record<string, unknown> };
    expect(field.type).toBe("richtext");
    expect(field.options).toBeDefined();
    expect(field.options!.underline).not.toBe(false);
  });
});

describe("a new text block", () => {
  it("starts on columns 3 to 10, as the text of his case studies does", () => {
    expect(startingPlacement("RichText")).toEqual({ start: 3, span: 8 });
    expect(NEW_BLOCKS.RichText.placement).toEqual({ start: 3, span: 8 });
  });

  it("moves no stored text: a block read from an old file with no columns keeps the 7 it was laid out on", () => {
    expect(placementOnRead("RichText")).toEqual({ start: 3, span: 7 });
    for (const type of ["SectionHeading", "Video", "Image", "Embed"]) expect(placementOnRead(type, "inline")).toEqual(startingPlacement(type, "inline"));
  });
});
