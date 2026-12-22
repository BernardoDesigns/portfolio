import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseShell } from "../../components/case/CaseShell";
import { SiteFooter } from "../../components/SiteFooter";
import { SiteNav } from "../../components/SiteNav";
import { GLIDE } from "../../components/home/ScrollDot";
import { WorkLink } from "../../components/home/WorkLink";
import { GLIDE as RIDE } from "../../components/home/glide";

const read = (path: string) => readFileSync(path, "utf8");

/** Work is in every page's header (Bernardo, Dec 17, 2026). On home it rides to the index at the scroll dot's pace. */
describe("Work in every header", () => {
  it("is a plain link to the index on the home page, drawn like the bar's own", () => {
    expect(renderToStaticMarkup(createElement(WorkLink))).toBe('<a href="#work" class="site-nav-link">Work</a>');
    expect(read("components/home/HomePage.tsx")).toMatch(/<div className="home-top">\s*<WorkLink \/>\s*<SocialRow \/>\s*<ThemeSwitch \/>/);
  });

  it("is in the bar of the case study and photography pages", () => {
    expect(renderToStaticMarkup(createElement(SiteNav))).toMatch(/<a[^>]*href="\/#work"[^>]*>Work<\/a>/);
    // In edit mode the same bar keeps its reader in edit mode, and its links leave the canvas frame for the top window.
    const editing = renderToStaticMarkup(createElement(SiteNav, { editing: true }));
    expect(editing).toMatch(/<a href="\/edit" class="site-nav-link" target="_top"><span class="site-nav-logo" aria-hidden="true"><\/span><span>Bernardo<span class="site-nav-surname"> Garcia<\/span><\/span><\/a>/);
    expect(editing).toMatch(/<a href="\/edit#work" class="site-nav-link" target="_top">Work<\/a>/);
    // Nothing else differs: the same header, links, social row and theme switch.
    const shape = (html: string) => html.replace(/<a [^>]*class="site-nav-link"[^>]*>/g, "<a>");
    expect(shape(editing)).toBe(shape(renderToStaticMarkup(createElement(SiteNav))));
    expect(read("app/(site)/work/[slug]/layout.tsx")).toContain("<CaseShell>");
    expect(read("components/PhotographyPage.tsx")).toContain("<SiteNav editing={editing} />");
    expect(read("components/case/CaseShell.tsx")).toContain("<SiteNav editing={editing} />");
  });

  it("starts level with the big name on home, and the name leaves the links their room on small phones", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/\.home-top \{[^}]*margin-bottom: -31\.5px;/);
    expect(css).toMatch(/\.home-mast \{[^}]*width: fit-content;\s*margin: 0\.033em 0 0;/);
    expect(css).toMatch(/margin-top: 0\.012em;[^}]*font-size: clamp\(36px, calc\(\(100vw - 2 \* var\(--gutter\) - 146px\) \/ 3\.82\), max\(48px, 7\.2vw\)\);/);
  });

  it("has his logo in front of the name, at his sizes, and the smallest phones drop the last name", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/\.site-nav > \.site-nav-link \{\s*gap: 18px;/);
    expect(css).toMatch(/\.site-nav-logo \{\s*flex: none;\s*width: 35px;\s*height: 35px;\s*background: url\("\/logo\.webp"\)/);
    expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.site-nav-logo \{\s*width: 29px;\s*height: 29px;/);
    expect(css).toMatch(/@media \(max-width: 359px\) \{\s*\.site-nav-surname \{\s*display: none;/);
    expect(existsSync("public/logo.webp")).toBe(true);
  });

  it("is drawn by CaseShell with the footer under the caller's main, and keeps edit mode when editing", () => {
    const shell = (editing: boolean) =>
      renderToStaticMarkup(createElement(CaseShell, { editing } as Parameters<typeof CaseShell>[0], createElement("main", null, "article")));
    expect(shell(false)).toMatch(/^<header class="site-nav">.*<\/header><main>article<\/main><footer class="site-foot case-foot">/);
    expect(shell(true)).toMatch(/href="\/edit" class="site-nav-link" target="_top"/);
    expect(shell(true)).toContain("<main>article</main>");
  });

  it("rides with the scroll dot's own ride: one module, one pace", () => {
    expect(RIDE).toEqual({ pace: 0.4, ease: 600 });
    expect(GLIDE).toBe(RIDE);
    for (const file of ["components/home/ScrollDot.tsx", "components/home/WorkLink.tsx"]) {
      expect(read(file)).toMatch(/import { [^}]*\bglide\b[^}]* } from "\.\/glide";/);
      expect(read(file)).not.toMatch(/glideStep|GLIDE\.pace \*|behavior: "smooth"/);
    }
  });

  it("goes there at once with reduced motion or from below the index", () => {
    expect(read("components/home/WorkLink.tsx")).toContain("if (matchMedia(REDUCE).matches || scrollY >= place() - 1) {");
  });
});

/** One gap in every row of links, on every page (Bernardo, Dec 17, 2026): 21.25px from ink to ink. */
describe("the nav rhythm", () => {
  const css = read("app/globals.css");

  it("is one number, used by the home header, the site bar and the social row", () => {
    expect(css).toMatch(/:root \{\s*--nav-gap: 21\.25px;\s*\}/);
    expect(css).toMatch(/\.home-top \{[^}]*gap: var\(--nav-gap\);/);
    expect(css).toMatch(/\.site-nav > nav \{[^}]*gap: var\(--nav-gap\);/);
    expect(css).toMatch(/\.social-row \{[^}]*gap: var\(--nav-gap\);/);
  });

  it("gives back each glyph's own air, split so every target starts on the switch's pixel fraction", () => {
    // (44 - drawn width) is the two airs together; each step to the next target is a whole number of pixels.
    const air = { github: [12.25, 12.5, 19.25], linkedin: [12.75, 12.75, 18.5], flickr: [11.5, 12, 20.5], email: [12.25, 12.25, 19.5] };
    for (const [left, right, drawn] of Object.values(air)) expect(left + right).toBe(44 - drawn);
    const row = [air.github, air.linkedin, air.flickr, air.email, [5, 5, 34]];
    for (let i = 0; i < row.length - 1; i += 1) expect(Number.isInteger(44 + 21.25 - row[i][1] - row[i + 1][0])).toBe(true);
    for (const [name, [left, right]] of Object.entries(air)) {
      if (name === "email") continue; // the default
      expect(css).toContain(`[data-glyph="${name}"] {\n  --air-left: ${left}px;\n  --air-right: ${right}px;\n}`);
    }
    expect(css).toMatch(/\.social-row > li \{\s*margin-inline: calc\(-1 \* var\(--air-left, 12\.25px\)\) calc\(-1 \* var\(--air-right, 12\.25px\)\);/);
  });

  it("names each glyph on its item, and starts a row on a whole pixel", () => {
    const row = renderToStaticMarkup(createElement(SiteFooter));
    expect(row).toContain('<ul class="social-row"><li data-glyph="github">');
    expect(css).toMatch(/\.home-top,\s*\.site-nav > nav \{\s*margin-right: calc\(round\(var\(--frame-edge\), 1px\) - var\(--frame-edge\)\);/);
  });
});

describe("the bar on phones", () => {
  it("keeps the contact link beside Work and the switch, on every page (Bernardo, Dec 17, 2026)", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.site-nav > nav li:not\(:has\(a\[href\^="mailto:"\]\)\) \{\s*display: none;/);
    expect(css).toMatch(/@media \(max-width: 699px\) \{\s*\.home-top li:not\(:has\(a\[href\^="mailto:"\]\)\) \{\s*display: none;/);
    expect(css).not.toMatch(/\.site-nav > nav > ul \{\s*display: none;/);
  });
});

describe("the footer", () => {
  it("is dated for the public launch in January 2027", () => {
    expect(renderToStaticMarkup(createElement(SiteFooter))).toContain("<p>© 2027 BernardoDesigns</p>");
  });
});
