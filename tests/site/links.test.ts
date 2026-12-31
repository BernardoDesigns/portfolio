import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// Links in a case study's text (Bernardo, Dec 29, 2026: "Pink words", then "Publish pink everywhere").
const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8");
const own = css.slice(css.indexOf("/* ==== Links ===="), css.indexOf("/* ==== Case study blocks"));
const plain = own.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ");
// A caption's links too (Bernardo, Dec 30, 2026): under an image, a video or an embed, and under a slide.
const LINK = ":is(.rich-text, .case-header, .embed-link, .case-study figcaption, .slide-captions) a";
const AWAY = `${LINK}[href^="http" i]`;
const rule = (selector: string) => {
  const at = plain.indexOf(`${selector} {`);
  return at < 0 ? "" : plain.slice(at, plain.indexOf("}", at) + 1);
};

describe("links in a study's text", () => {
  it("sets the words in Marking pink with a 1.5px underline, 3px under the pointer, and no theme rule of its own", () => {
    expect(rule(LINK)).toBe(`${LINK} { color: var(--color-signal); text-decoration: underline; text-decoration-thickness: 1.5px; text-underline-offset: 0.2em; }`);
    expect(rule(`${LINK}:hover`)).toBe(`${LINK}:hover { text-decoration-thickness: 3px; }`);
    expect(plain).not.toMatch(/data-theme|prefers-color-scheme|#[0-9a-f]{3,8}\b(?![^"]*")/i);
    // Nothing later in the sheet takes the color back.
    const rest = (css.slice(0, css.indexOf("/* ==== Links ====")) + css.slice(css.indexOf("/* ==== Case study blocks"))).replace(/\/\*[\s\S]*?\*\//g, "");
    expect(rest).not.toMatch(/(?:\.rich-text|\.case-header|\.embed-link|\.home-bio|\.ProseMirror)[^{}]* a(?::hover|:visited)?\s*{[^}]*(?:color|text-decoration)/);
  });

  it("ends a link that leaves the site in the Open arrow, in the link's color, and leaves this site's own addresses bare", () => {
    const arrow = rule(`${AWAY}:not([href^="https://bernardodesigns.com" i], [href^="https://www.bernardodesigns.com" i])::after`);
    expect(arrow).toMatch(/content: ""; display: inline-block; width: 0\.78em; height: 0\.78em; margin-left: 0\.18em;/);
    expect(arrow).toMatch(/background: currentColor; mask: url\("data:image\/svg\+xml,[^"]*"\) center \/ contain no-repeat;/);
    // The same drawing as OpenGlyph's family: an arrow up and to the right.
    expect(arrow).toContain("d='M7 17 17.5 6.5M9 6.5h8.5V15'");
    // A path on this site ("/work/atelier") is not a web address, so it gets none.
    expect(plain).not.toMatch(/a(?:\[href\^="\/"\])?::after/);
  });

  it("nudges the arrow only under a real pointer and never under reduced motion", () => {
    const moving = plain.match(/@media \(hover: hover\) and \(prefers-reduced-motion: no-preference\) { (.*?) } }/)![1] + " }";
    expect(moving).toBe(`${AWAY}::after { transition: translate var(--duration-pour) var(--ease-pour); } ${AWAY}:hover::after { translate: 0.12em -0.12em; }`);
    expect(plain.replace(/@media[^{]*{ .*? } }/g, "")).not.toMatch(/transition|animation|translate/);
  });
});
