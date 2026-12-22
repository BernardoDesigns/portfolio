import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { IndexDock } from "@/components/home/IndexDock";
import { metaLine, plainText } from "@/components/home/index-previews";
import { hangsUp, holdIn, leftOf, PREVIEW } from "@/components/home/preview-window";
import { ScrollDot } from "@/components/home/ScrollDot";
import type { RichTextDoc } from "@/lib/puck/rich-text";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {} }) }));

const read = (file: string) => readFileSync(file, "utf8");
const css = read("app/globals.css");
const previews = [{ href: "/work/atlas", title: "Atlas", meta: "Acme · Lead · 2024", summary: "A map." }];

/** The preview of a study on the home index (Bernardo's picks, Dec 22, 2026). */
describe("the words", () => {
  it("reads a summary as one line, whatever its marks, breaks and paragraphs", () => {
    const text = (text: string, bold = false) => ({ type: "text", text, ...(bold ? { marks: [{ type: "bold" }] } : {}) });
    const doc = {
      type: "doc",
      content: [
        { type: "paragraph", content: [text("One "), text("bold", true), text(" line."), { type: "hardBreak" }, text("Two.")] },
        { type: "paragraph", content: [text("Three.")] },
      ],
    } as unknown as RichTextDoc;
    expect(plainText(doc)).toBe("One bold line. Two. Three.");
    expect(plainText({ type: "doc", content: [] } as unknown as RichTextDoc)).toBe("");
  });

  it("joins the fields that are filled in, with no stray dot", () => {
    expect(metaLine("Acme", "Lead", 2024)).toBe("Acme · Lead · 2024");
    expect(metaLine("", "Lead", 2024)).toBe("Lead · 2024");
  });
});

describe("where the window goes", () => {
  it("waits 200ms, and its button is the size the stylesheet draws", () => {
    expect(PREVIEW.dwell).toBe(200);
    const { width, height } = PREVIEW.button;
    expect(css).toContain(`.home-dot[data-over="row"] {\n  width: ${width}px;\n  height: ${height}px;\n  margin: -${height / 2}px 0 0 -${width / 2}px;`);
    expect(css).toContain(`.home-preview[data-row] {\n  --box-left: -${width / 2}px;\n  --box-top: -${height / 2}px;`);
  });

  it("keeps the button in the window and the window on the screen, wherever the pointer is", () => {
    for (const view of [700, 1280, 1920]) {
      for (let pointer = 0; pointer <= view; pointer += 10) {
        const x = holdIn(pointer, view);
        const left = x + leftOf(x, 440, view);
        expect(left).toBeGreaterThanOrEqual(PREVIEW.edge);
        expect(left + 440).toBeLessThanOrEqual(view - PREVIEW.edge);
        expect(left).toBeLessThanOrEqual(x - 68 - PREVIEW.pad);
        expect(left + 440).toBeGreaterThanOrEqual(x + 68 + PREVIEW.pad);
      }
    }
  });

  it("hangs up only when it does not fit below and there is more room above", () => {
    expect(hangsUp(200, 320, 900)).toBe(false);
    expect(hangsUp(800, 320, 900)).toBe(true);
    expect(hangsUp(100, 320, 300)).toBe(false);
  });
});

describe("the phone's button", () => {
  it("sits in the dock and fades in as it comes up, with nothing travelling from the finger", () => {
    expect(css).toMatch(/\.index-dock\[data-open\] \.index-dock-open \{\s*opacity: 1;\s*transition: opacity var\(--duration-pour\) var\(--ease-case-fade\) calc\(var\(--duration-pour\) \/ 2\);[^}]*@starting-style \{\s*opacity: 0;/);
    expect(css + read("components/home/IndexDock.tsx")).not.toMatch(/index-dock-flight|data-flying/);
  });
});

describe("what is on the page before anyone points at a row", () => {
  it("has an empty window and an inert dock, so nothing is read twice", () => {
    const dot = renderToStaticMarkup(createElement(ScrollDot, { previews }));
    expect(dot).toMatch(/^<div class="home-dot-anchor" aria-hidden="true">/);
    expect(dot).toContain('<span class="home-dot-open">Click to open</span>');
    expect(dot).not.toContain("Atlas");
    const dock = renderToStaticMarkup(createElement(IndexDock, { previews }));
    expect(dock).toContain('role="dialog"');
    expect(dock).toContain('inert=""');
    expect(dock).not.toContain("Atlas");
  });

  it("stays out of edit mode, where a press on a row belongs to the editor", () => {
    expect(read("components/home/HomePage.tsx")).toContain("{previews && !editing ? <IndexDock previews={previews} /> : null}");
    expect(read("app/edit/page.tsx")).not.toContain("previews");
  });

  it("travels nowhere with reduced motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.home-dot,\s*\.home-dot::before,\s*\.home-preview \*,\s*\.index-dock,\s*\.index-dock\[data-open\] \.index-dock-open,[^}]*transition: none;/);
  });
});
