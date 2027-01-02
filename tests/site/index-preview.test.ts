import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { letsGo, SWIPE } from "@/components/home/dock-swipe";
import { IndexDock } from "@/components/home/IndexDock";
import { plainText, previewOf } from "@/components/home/index-previews";
import { holdDown, holdIn, isApart, leftOf, PREVIEW } from "@/components/home/preview-window";
import { RowPreviews } from "@/components/case/RowPreviews";
import { ScrollDot } from "@/components/home/ScrollDot";
import type { RichTextDoc } from "@/lib/puck/rich-text";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push() {} }) }));

const read = (file: string) => readFileSync(file, "utf8");
const css = read("app/globals.css");
const previews = [{ href: "/work/atlas", title: "Atlas", summary: "A map." }];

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

});

describe("where the dot steps aside", () => {
  it("gives the regular pointer back over every link and button but a row, so the footer's match the header's", () => {
    // The script hides the dot and the stylesheet shows the cursor: both name the whole home page, not one row of links.
    expect(read("components/home/ScrollDot.tsx")).toContain('closest?.(".home :is(a, button)")');
    expect(css).toMatch(/\.dot-cursor \.home :is\(a, button\):not\(\.index-row\),\s*\.dot-cursor \.home :is\(a, button\):not\(\.index-row\) \* \{\s*cursor: pointer;/);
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

  it("always has the button at its foot (Bernardo, Dec 23, 2026), and is whole on the screen wherever the pointer is", () => {
    const foot = PREVIEW.pad + PREVIEW.button.height / 2;
    for (let pointer = 0; pointer <= 800; pointer += 10) {
      const y = holdDown(pointer, 320, 800);
      expect(y + foot - 320).toBeGreaterThanOrEqual(PREVIEW.edge);
      expect(y + foot).toBeLessThanOrEqual(800 - PREVIEW.edge);
    }
    expect(holdDown(500, 320, 800), "on the pointer wherever there is room").toBe(500);
    expect(holdDown(-40, 320, 800), "a row scrolled off takes it along").toBe(-40);
    expect(css).toMatch(/\.home-preview-copy \{[^}]*padding: 22px 22px 70px;/);
    expect(css + read("components/home/preview-window.ts")).not.toMatch(/data-up|dataset\.up/);
  });

  it("gives the regular pointer back while the button is held off it", () => {
    expect(isApart(298, 100)).toBe(true);
    expect(isApart(500, 500)).toBe(false);
    expect(css).toMatch(/\.dot-cursor\.dot-apart [^{]*\.index-list \* \{\s*cursor: pointer;/);
  });
});

describe("the phone's button", () => {
  it("sits in the dock and fades in as it comes up, with nothing travelling from the finger", () => {
    expect(css).toMatch(/\.index-dock\[data-open\] \.index-dock-open \{\s*opacity: 1;\s*transition: opacity var\(--duration-pour\) var\(--ease-case-fade\) calc\(var\(--duration-pour\) \/ 2\);[^}]*@starting-style \{\s*opacity: 0;/);
    expect(css + read("components/home/IndexDock.tsx")).not.toMatch(/index-dock-flight|data-flying/);
  });
});

describe("the swipe that closes the dock (Bernardo, Dec 23, 2026)", () => {
  it("closes on a long pull or a flick down, and goes back up on anything less", () => {
    expect(letsGo(90, 0, 340)).toBe(true);
    expect(letsGo(80, 0, 340)).toBe(false);
    expect(letsGo(SWIPE.far + 1, 0, 900)).toBe(true);
    expect(letsGo(20, 0.6, 340)).toBe(true);
    expect(letsGo(20, 0.1, 340)).toBe(false);
  });

  it("stays open when the finger never pulled it down, or was on its way back up", () => {
    expect(letsGo(0, 2, 340)).toBe(false);
    expect(letsGo(200, -0.5, 340)).toBe(false);
  });

  it("is hinted at by a handle that is a button, in place of an X", () => {
    const dock = read("components/home/IndexDock.tsx");
    expect(dock).toContain('<button type="button" className="index-dock-grip" aria-label="Close preview" onClick={close} />');
    expect(dock).not.toContain("<svg");
    expect(css).toMatch(/\.index-dock-top \{\s*position: sticky;\s*top: 0;/);
  });

  it("listens for moves it can hold back, or the page would scroll behind it", () => {
    expect(read("components/home/dock-swipe.ts")).toMatch(/const live = \{ passive: false \};[\s\S]*"touchmove", onMove, live[\s\S]*"wheel", onWheel, live/);
    expect(css).toMatch(/\.index-dock\[data-open\]\[data-held\] \{\s*transition: none;/);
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

  it("stays out of edit mode, where a tap on a row belongs to the editor", () => {
    expect(read("components/home/HomePage.tsx")).toContain("{previews && !editing ? <IndexDock previews={previews} /> : null}");
  });

  // Bernardo, Jan 1, 2027: "I want the preview window to also show when you hover an index row when in edit mode".
  it("edit mode has the window on its rows, stepping aside off a row's link and while a row is carried, a menu is open, a study opens or a field is open", () => {
    const home = read("components/home/HomePage.tsx");
    expect(home).toContain("{previews && editing ? <RowDot previews={previews} list={EDIT_LIST} rowsOnly quiet={EDIT_QUIET} /> : null}");
    expect(home).toContain('const EDIT_LIST = ".home[data-editing] .index-edit-list";');
    expect(home).toContain('`${EDIT_LIST} [data-carried], ${EDIT_LIST} [aria-expanded="true"], [data-case-drain], :root[data-edit-parked]`');
    // Each row's words are keyed by the editor's own address for it.
    expect(read("app/edit/page.tsx")).toContain("href: `/edit/work/${slug}`, title, summary");
    // Only the row's link gives its pointer up, and the link covers its slab so two rows share no gap.
    expect(css).toMatch(/\.dot-cursor \.index-edit-list \.index-row,\s*\.dot-cursor \.index-edit-list \.index-row \* \{\s*cursor: none;/);
    expect(css).toMatch(/\.index-edit-list \.index-row::after \{[^}]*inset: calc\(var\(--rule-slab\) \* -1\) 0 100%;/);
  });

  it("travels nowhere with reduced motion", () => {
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.home-dot,\s*\.home-dot::before,\s*\.home-preview \*,\s*\.index-dock,\s*\.index-dock\[data-open\],\s*\.index-dock\[data-open\] \.index-dock-open,[^}]*transition: none;/);
  });
});

/** The same preview on the pair of rows that ends a case study (Bernardo, Dec 22, 2026). */
describe("the end of a case study", () => {
  it("has its own dot and dock, both empty until a row is reached", () => {
    const html = renderToStaticMarkup(createElement(RowPreviews, { previews }));
    expect(html).toMatch(/^<div class="home-dot-anchor row-dot" aria-hidden="true"><div class="home-preview">/);
    expect(html).toContain('<span class="home-dot-open">Click to open</span>');
    expect(html).toMatch(/<div class="index-dock" role="dialog"[^>]*inert=""><\/div>$/);
    expect(html).not.toContain("Atlas");
  });

  it("shows the dot on the rows only, over the Top dot", () => {
    expect(css).toMatch(/\.row-dot \{\s*z-index: 7;/);
    expect(css).toMatch(/\.row-dot \.home-dot:not\(\[data-shown\]\) \{\s*opacity: 0;/);
    expect(css).toMatch(/\.dot-cursor \.case-neighbours \.index-list,\s*\.dot-cursor \.case-neighbours \.index-list \* \{\s*cursor: none;/);
  });

  it("keeps out of edit mode: only the public layout draws it", () => {
    expect(read("app/(site)/work/[slug]/layout.tsx")).toContain("<RowPreviews previews={previews} />");
    expect(read("lib/puck/frames.tsx") + read("components/case/CaseNeighbours.tsx")).not.toContain("RowPreviews");
  });

  it("leaves the client, the role and the year to the case study page, and sets a study's labels as the one line over the title", () => {
    const summary = { type: "doc", content: [] };
    const study = { slug: "atlas", root: { props: { title: "Atlas", client: "Acme", role: "Lead", year: 2024, summary, labels: ["Built with AI", "Designed for AI"] } } };
    const preview = previewOf(study as unknown as Parameters<typeof previewOf>[0]);
    // Bernardo, Dec 30, 2026: "the preview window should only show the label (tags) not the eyebrow ones".
    expect(preview).not.toHaveProperty("meta");
    expect(JSON.stringify(preview)).not.toMatch(/Acme|Lead|2024/);
    expect(preview.labels).toBe("Built with AI · Designed for AI");
    expect(previewOf({ ...study, root: { props: { ...study.root.props, labels: [] } } } as unknown as Parameters<typeof previewOf>[0])).not.toHaveProperty("labels");
    // The window's sheet keeps an empty line for them, which takes no room; the dock draws the line only when there is one.
    expect(read("components/home/PreviewSheet.tsx")).toMatch(/<p className="home-preview-labels" \/>\s*<p className="home-preview-title" \/>/);
    for (const file of ["components/home/PreviewSheet.tsx", "components/home/IndexDock.tsx", "components/home/preview-window.ts"]) expect(read(file)).not.toContain("meta");
    expect(css).not.toContain("home-preview-meta");
    expect(read("components/home/preview-window.ts")).toContain('labels.textContent = preview.labels ?? "";');
    expect(read("components/home/IndexDock.tsx")).toContain('{shown.labels && <p className="home-preview-labels">{shown.labels}</p>}');
    expect(css).toMatch(/\.home-preview-labels \{[^}]*font-weight: 700;/);
    expect(css).toMatch(/\.home-preview-labels:empty \{\s*display: none;/);
    // The line wears the case study eyebrow's case and spacing (Bernardo, Dec 28, 2026), read from that rule so it can't drift.
    const eyebrow = css.match(/\.case-eyebrow \{[^}]*\}/)![0];
    for (const rule of [/\.home-preview-labels \{[^}]*\}/]) {
      for (const line of ["letter-spacing", "text-transform"]) {
        const want = eyebrow.match(new RegExp(`${line}: [^;]+;`))![0];
        expect(css.match(rule)![0]).toContain(want);
      }
    }
  });

  it("gives a row the words of its study", () => {
    const summary = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "A map." }] }] };
    const study = { slug: "atlas", root: { props: { title: "Atlas", client: "Acme", role: "Lead", year: 2024, summary } } };
    expect(previewOf(study as unknown as Parameters<typeof previewOf>[0])).toEqual(previews[0]);
  });
});
