import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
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
    for (const page of ["app/(site)/work/[slug]/layout.tsx", "components/PhotographyPage.tsx"]) expect(read(page)).toContain("<SiteNav />");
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

describe("Work beside the envelope on phones", () => {
  it("keeps one gap, ink to ink, on both sides of the envelope (21.25px)", () => {
    const phone = read("app/globals.css").match(/@media \(max-width: 699px\) \{\s*\.home-top li:not[^@]*?\n\}\n/)?.[0] ?? "";
    // Measured from pixels at 8x: with 4px the k's ink ends 21.25px from the envelope's, the envelope-to-switch gap.
    expect(phone).toMatch(/\.home-top \.site-nav-link \{\s*padding-right: 4px;\s*\}/);
  });
});

describe("the footer", () => {
  it("is dated for the public launch in January 2027", () => {
    expect(renderToStaticMarkup(createElement(SiteFooter))).toContain("<p>© 2027 Bellwether Designs</p>");
  });
});
