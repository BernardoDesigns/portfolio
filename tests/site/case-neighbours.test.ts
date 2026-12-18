import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackToTop } from "../../components/case/BackToTop";
import { CaseNeighbours } from "../../components/case/CaseNeighbours";
import { neighboursOf } from "../../components/case/neighbours";

const order = ["a", "b", "c"].map((slug) => ({ slug, title: slug.toUpperCase() }));
const css = readFileSync("app/globals.css", "utf8");

/** Previous and Next project, and back to top, at the end of a case study (Bernardo, Dec 18, 2026). */
describe("the end of a case study", () => {
  it("steps through the index's order and wraps at the ends", () => {
    expect(neighboursOf(order, "b")).toEqual({ previous: { slug: "a", title: "A", position: 1 }, next: { slug: "c", title: "C", position: 3 } });
    expect(neighboursOf(order, "c").next).toEqual({ slug: "a", title: "A", position: 1 });
    expect(neighboursOf(order, "a").previous).toEqual({ slug: "c", title: "C", position: 3 });
    expect(neighboursOf(order.slice(0, 1), "a")).toEqual({});
    expect(neighboursOf(order, "hidden")).toEqual({});
  });

  it("draws them as the home index's rows, numbered by place, with the way on the right", () => {
    const html = renderToStaticMarkup(createElement(CaseNeighbours, neighboursOf(order, "b")));
    expect(html).toMatch(/<a rel="prev" class="slab index-row" href="\/work\/a"><span class="index-num" aria-hidden="true">01<\/span><span class="index-title">A<\/span><span class="index-year">← Previous<\/span><\/a>/);
    expect(html).toMatch(/<a rel="next" class="slab index-row" href="\/work\/c">.*03.*C.*Next →/);
    expect(renderToStaticMarkup(createElement(CaseNeighbours, {}))).toBe("");
  });

  it("keeps the editor in edit mode", () => {
    const html = renderToStaticMarkup(createElement(CaseNeighbours, { ...neighboursOf(order, "b"), editing: true }));
    expect(html).toContain('href="/edit/work/a"');
    expect(html).toContain('href="/edit/work/c"');
  });

  it("puts back to top in a band of its own, the home dot turned up", () => {
    expect(renderToStaticMarkup(createElement(BackToTop))).toMatch(/^<div class="back-to-top"><button type="button" class="home-dot back-to-top-dot"[^>]*><svg[\s\S]*<\/svg><span class="home-dot-label">Top<\/span><\/button><\/div>$/);
    expect(css).toMatch(/\.back-to-top \{[^}]*padding-block: clamp\(40px, 6vw, 72px\) calc\(clamp\(40px, 6vw, 72px\) \+ 18px\);/);
  });
});

/** Work in the footer (Bernardo, Dec 18, 2026): the header's link and rhythm, at the foot of every page. */
describe("the footer's Work link", () => {
  it("leads the footer's row, before the social links, and goes to the index", async () => {
    const { SiteFooter } = await import("../../components/SiteFooter");
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(html).toMatch(/^<footer class="site-foot"><nav class="site-foot-nav" aria-label="Footer"><a class="site-nav-link" href="\/#work">Work<\/a><ul class="social-row">/);
  });

  it("keeps the nav rhythm: a whole-pixel link, its text at the right, the row on a whole pixel", () => {
    expect(css).toMatch(/\.site-foot-nav \{\s*display: flex;\s*align-items: center;\s*gap: var\(--nav-gap\);/);
    expect(css).toMatch(/\.site-foot-nav > \.site-nav-link \{\s*justify-content: flex-end;\s*width: round\(calc\(4ch \+ 20px\), 1px\);\s*margin-inline: -10px;\s*padding-right: calc\(10px - 0\.046em\);/);
    expect(css).toMatch(/\.site-foot-nav \{\s*margin-left: calc\(round\(var\(--frame-edge\), 1px\) - var\(--frame-edge\)\);/);
  });
});
