import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { ElementTools } from "../../components/editor/tools";

// The site half of docs/specs/hero-fixed.md: the header's add-a-number slot, its cell, and the cover's fixed image tools.
const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\s+/g, " ");
const base = { title: "Atlas", client: "C", role: "R", year: 2016, summary: null, cover: { src: "/c.png", alt: "", width: 1910, height: 1064 } };
const metric = (n: number) => ({ value: `${n}x`, label: `Label ${n}` });
const add = createElement("button", { type: "button" }, "Add a number");
const header = (props: object) => renderToStaticMarkup(createElement(CaseStudyHeader, { ...base, ...props }));
// Each button's name: its aria-label, or else its text.
const buttons = (html: string) =>
  [...html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)].map(([, attrs, inner]) => attrs.match(/aria-label="([^"]+)"/)?.[1] ?? inner.replace(/<[^>]+>/g, ""));

describe("hero fixed: the add-a-number slot", () => {
  it("leaves the public markup as it was when no slot is passed", () => {
    for (const metrics of [[], [metric(1)], [metric(1), metric(2), metric(3)]]) {
      const html = header({ metrics });
      expect(html).not.toContain("case-add-metric");
      expect(html.includes("<dl>")).toBe(metrics.length > 0);
    }
  });

  it("sets the slot as the row's last cell while there are fewer than 3 metrics, and draws the row for it with none", () => {
    expect(header({ metrics: [], addMetric: add })).toContain('<dl><div class="case-add-metric"><button type="button">Add a number</button></div></dl>');
    expect(header({ metrics: [metric(1), metric(2)], addMetric: add })).toMatch(/<dd>2x<\/dd><\/div><div class="case-add-metric"><button[^>]*>Add a number<\/button><\/div><\/dl>/);
    expect(header({ metrics: [metric(1), metric(2), metric(3)], addMetric: add })).not.toContain("case-add-metric");
  });

  it("styles the cell's button as a dashed 1px outline in the text colour, mono capitals, no hue", () => {
    const rule = css.match(/\.case-header > dl > \.case-add-metric > button \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toContain("border: var(--rule-divider) dashed var(--fg);");
    expect(rule).toContain("color: var(--fg);");
    expect(rule).toContain("font-family: var(--font-mono);");
    expect(rule).toContain("font-size: var(--mono-size);");
    expect(rule).toContain("text-transform: uppercase;");
    expect(rule).toContain("background: transparent;");
  });
});

describe("hero fixed: the cover's image tools", () => {
  it("are Replace image and Alt text only when fixed", () => {
    const html = renderToStaticMarkup(createElement(ElementTools, { mode: "image", onAction: () => {}, fixed: true }));
    expect(buttons(html)).toEqual(["Replace image", "Alt text"]);
  });

  it("keep Caption and the move, Duplicate and Delete tools otherwise", () => {
    const html = renderToStaticMarkup(createElement(ElementTools, { mode: "image", onAction: () => {} }));
    expect(buttons(html)).toEqual(["Replace image", "Alt text", "Caption", "Move up", "Move down", "Duplicate", "Delete"]);
  });
});
