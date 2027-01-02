import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { BackToTop } from "../../components/case/BackToTop";
import { CaseNeighbours } from "../../components/case/CaseNeighbours";
import { kindredOf, neighboursOf } from "../../components/case/neighbours";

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
    expect(html).toMatch(/<a rel="prev" class="slab index-row" href="\/work\/a"><span class="index-num" aria-hidden="true">01<\/span><span class="index-title">A<\/span><span class="index-way" data-back="">Previous<svg.*?<\/svg><\/span><\/a>/);
    expect(html).toMatch(/<a rel="next" class="slab index-row" href="\/work\/c">.*03.*C.*Next<svg/);
    expect(renderToStaticMarkup(createElement(CaseNeighbours, {}))).toBe("");
  });

  it("keeps the editor in edit mode", () => {
    const html = renderToStaticMarkup(createElement(CaseNeighbours, { ...neighboursOf(order, "b"), editing: true }));
    expect(html).toContain('href="/edit/work/a"');
    expect(html).toContain('href="/edit/work/c"');
  });

  /** His kinds of project (Dec 18, 2026), as eyebrow labels (Dec 28, 2026), in the live index's order, with the two hidden studies at the end. */
  const tagged = [
    { slug: "casetext", labels: ["AI product", "Legal", "First design hire"] },
    { slug: "humble", labels: ["First design hire", "Systems"] },
    { slug: "smart", labels: ["AI product", "Legal"] },
    { slug: "priority", labels: ["Designed and built"] },
    { slug: "gridspace", labels: ["AI product"] },
    { slug: "atelier", labels: ["Designed and built"] },
    { slug: "dividend", labels: ["Designed and built"] },
  ].map((study) => ({ ...study, title: study.slug }));
  const pair = (list: typeof tagged, slug: string) => {
    const { like, next, different } = kindredOf(list, slug);
    return [like?.slug, next?.slug, different?.slug];
  };

  it("picks more of the same by the lead label and a change of pace by no shared label, reading down the index", () => {
    const live = tagged.slice(0, 5);
    expect(pair(live, "casetext")).toEqual(["smart", undefined, "priority"]);
    expect(pair(live, "humble")).toEqual(["casetext", undefined, "smart"]);
    expect(pair(live, "smart")).toEqual(["gridspace", undefined, "priority"]);
    expect(pair(live, "gridspace")).toEqual(["casetext", undefined, "humble"]);
    expect(pair(live, "priority"), "no sibling yet: a plain Next on top, and the change of pace is another study").toEqual([undefined, "gridspace", "casetext"]);
    expect(pair(tagged, "priority")).toEqual(["atelier", undefined, "gridspace"]);
    expect(kindredOf(live, "casetext").like).toEqual({ slug: "smart", title: "smart", position: 3 });
    const old = live.map(({ labels, ...study }) => ({ ...study, tags: labels }));
    expect(kindredOf(old, "casetext"), "the old Settings tags pick nothing: a study with no labels keeps Previous and Next").toEqual({});
    expect(pair(live, "SMART"), "an unknown study").toEqual([undefined, undefined, undefined]);
    expect(kindredOf([{ slug: "a", title: "A" }, ...live], "a"), "no labels: the page keeps Previous and Next").toEqual({});
    expect(pair([{ slug: "x", title: "x", labels: [" legal "] }, ...live], "x")[0], "labels match whatever their case or spacing").toBe("casetext");
  });

  it("never strands a study: the smart rows reach every study from every other", () => {
    for (const list of [tagged.slice(0, 5), tagged.slice(0, 6), tagged]) {
      for (const from of list) {
        const seen = new Set([from.slug]);
        const queue = [from.slug];
        while (queue.length > 0) {
          for (const slug of pair(list, queue.pop() as string)) {
            if (slug === undefined || seen.has(slug)) continue;
            seen.add(slug);
            queue.push(slug);
          }
        }
        expect([...seen].sort(), `from ${from.slug} of ${list.length}`).toEqual(list.map((study) => study.slug).sort());
      }
    }
  });

  it("labels the smart rows by what they are", () => {
    const html = renderToStaticMarkup(createElement(CaseNeighbours, kindredOf(tagged.slice(0, 5), "casetext")));
    expect(html).toMatch(/href="\/work\/smart"><span class="index-num" aria-hidden="true">03<\/span><span class="index-title">smart<\/span><span class="index-way">More like this<svg.*?<\/svg><\/span>/);
    expect(html).toMatch(/href="\/work\/priority">.*04.*Something different<svg/);
    expect(html).not.toContain("Previous");
    expect(renderToStaticMarkup(createElement(CaseNeighbours, kindredOf(tagged.slice(0, 5), "priority")))).toMatch(/Next<svg.*Something different<svg/);
  });

  it("sets every eyebrow in Title Case, however it was typed", () => {
    expect(css).toMatch(/\.home-label:not\(\.facade-caption\) \{\s*text-transform: capitalize;\s*\}/);
    expect(css).toMatch(/\.section-heading p \{[^}]*text-transform: capitalize;\s*\}/);
  });

  it("draws one dot on the right, all the way: it holds the corner while reading and parks in a band over the footer", () => {
    expect(renderToStaticMarkup(createElement(BackToTop)), "one button, never a second copy to trade places with").toMatch(
      /^<div class="back-to-top"><button type="button" class="home-dot back-to-top-dot"[^>]*><svg[\s\S]*?<\/svg><span class="home-dot-label">Top<\/span><\/button><\/div>$/,
    );
    expect(css).not.toContain("back-to-top-float");
    expect(css, "sticky, so the page brings the band up to the dot").toMatch(/\.back-to-top \{[^}]*position: sticky;[^}]*justify-content: flex-end;\s*padding-block: var\(--band-room\) var\(--band-foot\);/);
    expect(css, "one line everywhere: the editor dot's center, 16px + 22px in from the window's right edge").toMatch(/\.back-to-top \{[^}]*padding-inline: calc\(16px \+ 22px - 24px\);/);
    expect(css, "phones drop the label but keep it as the button's name").toMatch(/\.back-to-top-dot \.home-dot-label \{\s*width: 1px;\s*height: 1px;\s*overflow: hidden;\s*clip-path: inset\(50%\);/);
    expect(css, "holds the window's bottom right corner, above the label's line").toMatch(/\.back-to-top\[data-shown\] \{\s*bottom: calc\(var\(--corner\) \+ var\(--top-label\) \+ env\(safe-area-inset-bottom\) - var\(--band-foot\)\);\s*opacity: 1;/);
    expect(css, "comes in like the headline: from the left, on the headline's curve, while it fades").toMatch(/\.back-to-top-dot \{\s*--dot-slide: 24px;\s*translate: calc\(var\(--dot-slide\) \* -1\) 0;/);
    expect(css).toMatch(/\.back-to-top\[data-shown\] \.home-dot\.back-to-top-dot \{[^}]*translate var\(--duration-case-slide\) var\(--ease-case\);/);
    expect(css, "phones drop the label's line").toMatch(/@media \(max-width: 699px\) \{\s*\.back-to-top \{\s*--top-label: 0px;/);
    expect(css, "in edit mode it clears the editor's dot").toMatch(/\.site-nav:has\(a\[target="_top"\]\) ~ \.back-to-top \{\s*--corner: calc\(16px \+ 44px \+ 12px\);/);
    // Bernardo, Jan 2, 2027: the editor's dot, lifted 72px on a phone after typing, lay on the Top dot.
    expect(css, "and goes up with that dot when a phone lifts it").toMatch(/:root\[data-touch-typed\] \.site-nav:has\(a\[target="_top"\]\) ~ \.back-to-top \{\s*--corner: calc\(16px \+ 44px \+ 12px \+ 72px\);/);
    const src = readFileSync("components/case/BackToTop.tsx", "utf8");
    expect(src, "a press's ride up keeps the dot away until the top, or until the reader takes the page back").toMatch(/riding\.current = true;\s*setShown\(false\);/);
    expect(src, "nothing about the end rows hides it").toMatch(/setShown\(!riding\.current && view\.scrollY > 0 && \(past \|\| ended\)\)/);
    // Bernardo, Dec 29, 2026: the dot showed on a page nobody had scrolled. The closed enlarged view, next after the
    // band, has no box, and an empty box reads as the window's top: it is not the foot, and nor is anything floating.
    expect(src).toMatch(/while \(foot && \(foot\.getClientRects\(\)\.length === 0 \|\| view\.getComputedStyle\(foot\)\.position === "fixed"\)\) foot = foot\.nextElementSibling;/);
    expect(src).not.toContain('querySelector(".case-neighbours")');
  });

  // In the editor the dot is drawn inside the canvas's frame while the script runs in the host page, so the global
  // window is the wrong one: a press there scrolled nothing.
  it("scrolls the window the dot is drawn in, never the global one", () => {
    const src = readFileSync("components/case/BackToTop.tsx", "utf8");
    expect(src).toContain("const view = event.currentTarget.ownerDocument.defaultView ?? window;");
    expect(src).toContain('view.matchMedia("(prefers-reduced-motion: reduce)")');
    expect(src).toContain('view.scrollTo({ top: 0, behavior: reduced ? "instant" : "smooth" })');
    expect(src).not.toMatch(/(?<![.\w])(scrollTo|matchMedia)\(/);
  });
});

/** Work in the footer (Bernardo, Dec 18, 2026): the header's link and rhythm, at the foot of every page. */
describe("the footer's Work link", () => {
  it("leads the footer's row, before the social links, and goes to the index", async () => {
    const { SiteFooter } = await import("../../components/SiteFooter");
    const html = renderToStaticMarkup(createElement(SiteFooter));
    expect(html).toMatch(/^<footer class="site-foot"><nav class="site-foot-nav" aria-label="Footer"><a class="site-nav-link" href="\/#work">Work<\/a><ul class="social-row">/);
    // The theme switch ends the row, as it does in the header, and gives back the same air around its pill.
    expect(html).toMatch(/<\/ul><button[^>]*role="switch"[^>]*aria-label="Dark theme"[^>]*>.*<\/button><\/nav>/);
    expect(css).toMatch(/:is\(\.home-top, \.site-nav > nav, \.site-foot-nav\) > \.theme-switch \{\s*margin-inline: -4\.5px;/);
  });

  it("keeps the nav rhythm: a whole-pixel link, its text at the right, the row on a whole pixel", () => {
    expect(css).toMatch(/\.site-foot-nav \{\s*display: flex;\s*align-items: center;\s*gap: var\(--nav-gap\);/);
    expect(css).toMatch(/\.site-foot-nav > \.site-nav-link \{\s*justify-content: flex-end;\s*width: round\(calc\(4ch \+ 20px\), 1px\);\s*margin-inline: -10px;\s*padding-right: calc\(10px - 0\.046em\);/);
    expect(css).toMatch(/\.site-foot-nav \{\s*margin-left: calc\(round\(var\(--frame-edge\), 1px\) - var\(--frame-edge\)\);/);
  });
});
