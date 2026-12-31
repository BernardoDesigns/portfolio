import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { IndexList } from "../../components/IndexRow";
import { SiteNav } from "../../components/SiteNav";
import { SlabHeading } from "../../components/SlabHeading";
import { SocialRow } from "../../components/SocialRow";
import { setTheme } from "../../components/theme";
import { siteConfig } from "../../app/(site)/site-config";

const root = path.resolve(__dirname, "../..");
const read = (file: string) => readFileSync(path.join(root, file), "utf8");
const css = read("app/globals.css");

function filesUnder(dir: string): string[] {
  return readdirSync(path.join(root, dir)).flatMap((name) => {
    const rel = path.join(dir, name);
    return statSync(path.join(root, rel)).isDirectory() ? filesUnder(rel) : [rel];
  });
}
const sources = ["app", "components", "stories"].flatMap(filesUnder).filter((f) => /\.(css|tsx?)$/.test(f));
// Every rule whose selector ends with this one, joined.
const block = (selector: string) =>
  (css.match(new RegExp(`${selector.replace(/[.[\]()]/g, "\\$&")}\\s*{[^}]*}`, "g")) ?? []).join("\n");

describe("slab", () => {
  it("is a 6px top rule in the rules' color, which is mixed from the foreground color, full width, traded in dark", () => {
    expect(block(".slab")).toMatch(/border-top: var\(--rule-slab\) solid var\(--color-rule\);/);
    expect(css).toMatch(/--color-rule: var\(--color-concrete\);/);
    expect(css).toMatch(/--color-concrete: color-mix\(in srgb, var\(--fg\) 74%, transparent\);/);
    expect(css).toMatch(/--rule-slab: 6px;/);
    expect(css).toMatch(/\[data-theme="dark"\]\s*{[^}]*--fg: var\(--color-poured\)/);
  });

  it("renders as h1, h2 or h3 with the same classes, and takes a larger size only by prop", () => {
    const html = (as: "h1" | "h2" | "h3", size?: string) => {
      const props = { as, size, children: "Work" };
      return renderToStaticMarkup(createElement(SlabHeading, props));
    };
    expect(html("h1")).toBe('<h1 class="slab slab-heading">Work</h1>');
    expect(html("h3")).toBe('<h3 class="slab slab-heading">Work</h3>');
    expect(html("h2", "var(--type-mast-min)")).toContain("--slab-heading-size:var(--type-mast-min)");
    expect(block(".slab-heading")).toMatch(/font-size: var\(--slab-heading-size, var\(--type-heading-min\)\);[\s\S]*line-height: var\(--leading-statement\);/);
  });

  it("shows a footer story with the slab and one line of mono text, and builds one footer component", () => {
    expect(read("stories/SlabHeading.stories.tsx")).toMatch(/<footer className="slab[^"]*font-mono/);
    expect(filesUnder("components").filter((f) => /footer/i.test(f))).toEqual(["components/SiteFooter.tsx"]);
  });

  it("draws the one footer on the home page and under a case study, and the site bar above a case study", () => {
    expect(read("components/home/HomePage.tsx")).toContain("<SiteFooter data-wipe />");
    const layout = read("app/(site)/work/[slug]/layout.tsx");
    // CaseShell is the bar, what it is given, then the footer; the layout gives it the main and the back-to-top band.
    expect(layout).toMatch(/<CaseShell>\s*<ViewTransition[^>]*>\s*<main[\s\S]*<\/main>\s*<\/ViewTransition>\s*\{previews\.length > 0 \? <RowPreviews previews=\{previews\} \/> : null\}\s*<BackToTop \/>\s*<Lightbox \/>\s*<\/CaseShell>/);
    expect(read("components/case/CaseShell.tsx")).toMatch(/<SiteNav editing=\{editing\} \/>\s*\{children\}\s*<SiteFooter className="case-foot" \/>/);
    const bar = renderToStaticMarkup(createElement(SiteNav));
    expect(bar).toMatch(/<a[^>]*href="\/#story"[^>]*><span class="site-nav-logo" aria-hidden="true"><\/span><span>Bernardo<span class="site-nav-surname"> Garcia<\/span><\/span><\/a>/);
    expect(bar).toMatch(/<a[^>]*href="\/#work"[^>]*>Work<\/a>/);
    for (const { href } of siteConfig.social) expect(bar).toContain(`href="${href}"`);
    expect(bar).toMatch(/<\/ul><div class="social-menu"><button[\s\S]*<\/ul><\/div><\/div><button[^>]*role="switch"[^>]*aria-label="Dark theme"/);
    expect(read("components/home/HomePage.tsx")).toContain('id="work"');
  });

  it("shows the slab, outline and divider rules on the Tokens page", () => {
    const story = read("stories/Tokens.stories.tsx");
    for (const text of ["Slab, 6px", "Outline, 2px", "Divider, 1px"]) expect(story).toContain(text);
  });
});

describe("index row", () => {
  const rows = [
    { title: "Atlas", href: "/work/a" },
    { title: "Field notes", href: "/work/b" },
  ];

  it("numbers rows from their position in two digits, and renders nothing with no rows", () => {
    const html = renderToStaticMarkup(createElement(IndexList, { rows }));
    expect(html).toContain(">01<");
    expect(html).toContain(">02<");
    expect(html.match(/class="slab index-row"/g)).toHaveLength(2);
    expect(renderToStaticMarkup(createElement(IndexList, { rows: [] }))).toBe("");
  });

  it("ends in an arrow, not the year, beside the title at every width", () => {
    const html = renderToStaticMarkup(createElement(IndexList, { rows }));
    expect(html.match(/<span class="index-way"><svg[^>]*aria-hidden="true"><path d="M4\.5 12h15[^>]*><\/path><\/svg><\/span><\/a>/g)).toHaveLength(2);
    expect(html).not.toMatch(/\b(19|20)\d\d\b/);
    expect(block(".index-list")).toMatch(/grid-template-columns: auto 1fr auto;/);
    // Words beside the arrow go under the title with it up to 768. An arrow alone stays beside the title at every width.
    expect(css).toMatch(/@media \(width < 768px\) \{\s*\.case-neighbours \.index-list \{\s*grid-template-columns: auto 1fr;\s*\}\s*:is\(\.case-neighbours, \.index-edit-list\) \.index-way \{\s*grid-column: 2;/);
  });

  it("sits on the row's middle, in from both edges by one inset, with nothing between a row's fill and the next slab", () => {
    expect(block(".index-row")).toMatch(/--row-inset: 16px;\s*padding: 9px var\(--row-inset\);/);
    expect(block(".index-row")).not.toContain("margin");
    expect(css).toMatch(/@media \(width < 700px\) \{[^@]*\.index-row \{\s*--row-inset: 5px;/);
    expect(block(".index-way")).toMatch(/align-self: center;/);
  });

  it("sizes number and title at clamp(36px, 6vw, 96px) and the arrow at 12 to 16px, line height 1", () => {
    expect(css).toMatch(/--type-index: clamp\(36px, 6vw, 96px\);/);
    expect(block(".index-row")).toMatch(/font-size: var\(--type-index\);[\s\S]*line-height: var\(--leading-row\);/);
    expect(block(".index-way")).toMatch(/clamp\(var\(--type-mono-min\), 1\.5vw, var\(--type-mono-max\)\)/);
    expect(block(".index-list")).toMatch(/border-bottom: var\(--rule-slab\) solid var\(--color-rule\)/);
  });

  it("fills from the bottom edge on hover and focus in the token duration and curve, none when reduced", () => {
    expect(block(".index-row::before")).toMatch(/transform: scaleY\(0\);[\s\S]*transform-origin: bottom;[\s\S]*var\(--duration-pour\) var\(--ease-pour\)/);
    expect(css).toMatch(/\.index-row:is\(:hover, :where\(:root:not\(\[data-keys-idle\]\)\) :focus-visible\)::before\s*{\s*transform: scaleY\(1\);/);
    expect(css).toMatch(/\.index-row:is\(:hover, :where\(:root:not\(\[data-keys-idle\]\)\) :focus-visible\)\s*{\s*--row-t: 1;/);
    expect(block(".index-row")).toMatch(/color: color-mix\(in srgb, var\(--ground\) calc\(var\(--row-t\) \* 100%\), var\(--fg\)\);[\s\S]*transition: --row-t var\(--duration-pour\) var\(--ease-pour\);/);
    expect(block(".index-row")).not.toMatch(/transition: color/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*{[^}]*\.index-row::before[^}]*transition: none;/);
  });

  it("shares one number column across the list, so every title starts on one edge", () => {
    expect(css).toMatch(/\.index-list\s*{\s*display: grid;/);
    expect(css).toMatch(/\.index-list > li,\s*\.index-list \.index-row\s*{[^}]*grid-template-columns: subgrid;/);
  });

  it("opens a case study through the case-open boundaries, and nothing else uses a View Transition", () => {
    const users = sources.filter((f) => /view-transition|startViewTransition|viewTransition/i.test(read(f)) && !f.endsWith(".css") && f !== "components/BoardPour.tsx");
    expect(users.sort()).toEqual(["app/(site)/page.tsx", "app/(site)/work/[slug]/layout.tsx", "components/IndexRow.tsx", "components/blocks/CaseStudyHeader.tsx"].sort());
    // The board pour starts no transition: it only asks whether a case-open one is drawing (components/BoardPour.tsx).
    expect(read("components/BoardPour.tsx")).not.toMatch(/startViewTransition|<ViewTransition/);
  });
});

describe("icon controls", () => {
  it("trades the two colors on hover with no transition, and sizes the targets at 44px", () => {
    expect(css).toMatch(/\.btn:hover,\s*\.icon-link:hover\s*{[^}]*background: var\(--fg\);[^}]*color: var\(--ground\);/);
    expect(block(".icon-link:hover")).not.toMatch(/transition/);
    expect(block(".icon-link")).toMatch(/width: 44px;/);
    expect(css).toMatch(/\.btn,\s*\.icon-link\s*{[^}]*min-height: 44px;/);
  });

  it("keeps URLs and addresses in the site config only", () => {
    const config = siteConfig.social;
    expect(config.map((e) => e.href)).toEqual([
      "https://github.com/BernardoDesigns",
      "https://www.linkedin.com/in/bernardodesigns/",
      "/photography",
      "mailto:hello@bernardodesigns.com",
    ]);
    expect(config.map((e) => e.network)).not.toContain("x");
    // components/blocks/ is cms-owned until S5 and renders content URLs (e.g. the Vimeo player host), so it is out of this check.
    const holders = filesUnder("components").filter((f) => !f.includes("components/blocks/")).filter((f) => /https?:\/\/|mailto:|@[\w-]+\.\w{2,}/.test(read(f)));
    expect(holders).toEqual([]);
  });

  it("renders one link per entry in order, named for the network, none for no entries", () => {
    const html = renderToStaticMarkup(createElement(SocialRow, { entries: siteConfig.social }));
    expect([...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1])).toEqual(["GitHub", "LinkedIn", "Photography", "Contact"]);
    // Another site opens in a new tab; this site's photography page and the email address open in place.
    expect([...html.matchAll(/<a ([^>]*)>/g)].map((m) => /target="_blank" rel="noreferrer"/.test(m[1]))).toEqual([true, true, false, false]);
    expect(html).toContain('href="/photography"');
    expect(html).toContain('href="mailto:hello@bernardodesigns.com"');
    expect(renderToStaticMarkup(createElement(SocialRow, { entries: [] }))).toBe("");
  });

  it("draws five glyphs with a 1.5px stroke, no fill, currentColor, hidden from screen readers", () => {
    const icons = read("components/icons.tsx");
    expect(icons).toMatch(/viewBox="0 0 24 24"[\s\S]*fill="none"[\s\S]*stroke="currentColor"[\s\S]*strokeWidth="1\.5"[\s\S]*aria-hidden="true"/);
    expect(icons).not.toMatch(/\d\.\d*0\b/);
    for (const name of ["LinkedInGlyph", "GitHubGlyph", "CameraGlyph", "XGlyph", "EmailGlyph"]) expect(icons).toContain(`export const ${name}`);
  });
});

describe("theme switch", () => {
  it("sets data-theme and saves the choice", () => {
    const attrs: Record<string, string> = {};
    const saved: Record<string, string> = {};
    setTheme("dark", { setAttribute: (k, v) => void (attrs[k] = v) }, () => ({ setItem: (k, v) => void (saved[k] = v) }));
    expect(attrs).toEqual({ "data-theme": "dark" });
    expect(saved).toEqual({ theme: "dark" });
  });

  it("still sets the theme and throws nothing when storage is blocked", () => {
    const attrs: Record<string, string> = {};
    const blocked = () => {
      throw new Error("blocked");
    };
    expect(() => setTheme("light", { setAttribute: (k, v) => void (attrs[k] = v) }, blocked)).not.toThrow();
    expect(attrs).toEqual({ "data-theme": "light" });
  });

  it("puts the moon at the right end from CSS alone, for a saved choice and for the OS setting", () => {
    expect(css).toMatch(/\[data-theme="dark"\]\s*{[^}]*--moon-shift: 1;/);
    expect(css).toMatch(/\[data-theme="light"\]\s*{[^}]*--moon-shift: 0;/);
    expect(css).toMatch(/:root:not\(\[data-theme\]\)\s*{[^}]*--moon-shift: 1;/);
    // One filled moon in every theme: it only slides, and its color is the theme's text color.
    // On dark it also rides half a pixel higher, so its pale tip does not read a row low on the dark ground.
    expect(block(".moon")).toMatch(/translate\(calc\(var\(--moon-shift\) \* 15px\), calc\(var\(--moon-shift\) \* -0\.5px\)\)/);
    expect(block(".moon")).not.toMatch(/opacity/);
    expect(css).not.toMatch(/\.moon-(light|dark)/);
    expect(css).toMatch(/\.moon\s*{\s*transition:\s*none;/);
  });

  it("is a switch named Dark theme in a 44 by 44px hit area around a 35 by 20px pill", () => {
    const src = read("components/ThemeSwitch.tsx");
    expect(src).toMatch(/role="switch"/);
    expect(src).toMatch(/aria-label="Dark theme"/);
    expect(src).toMatch(/width="35" height="20"/);
    expect(block(".theme-switch")).toMatch(/width: 44px;\s*height: 44px;/);
  });

  it("draws its outline with the icons' line and color, and no fill, so the page's grain shows inside", () => {
    const line = /strokeWidth="([\d.]+)"/.exec(read("components/icons.tsx"))![1];
    const track = /<rect [^>]*className="theme-track" \/>/.exec(read("components/ThemeSwitch.tsx"))![0];
    expect(track).toContain(`strokeWidth="${line}"`);
    expect(block(".theme-track")).toMatch(/stroke: var\(--fg\);/);
    expect(block(".theme-track")).not.toMatch(/fill|stroke-width/);
  });
});

describe("carry-overs", () => {
  it("shows selected text in the two colors", () => {
    expect(block("::selection")).toMatch(/background: var\(--fg\);\s*color: var\(--ground\);/);
  });

  it("trades them back on the editor's Ink surfaces, where the page's pair would vanish", () => {
    const css = read("app/globals.css");
    expect(css).toMatch(/\.editor-surface\s*{\s*background: var\(--fg\);\s*color: var\(--ground\);/);
    expect(css).toMatch(/\.editor-surface::selection,\s*\.editor-surface ::selection\s*{\s*background: var\(--ground\);\s*color: var\(--fg\);/);
  });

  it("sets the theme and font classes in the decorator body, not in an effect", () => {
    const preview = read(".storybook/preview.tsx");
    expect(preview).not.toMatch(/useEffect|useLayoutEffect/);
    expect(preview).toMatch(/root\.setAttribute\("data-theme", globals\.theme\)/);
    expect(preview).toMatch(/root\.classList\.add\(\.\.\.fontVariables/);
  });

  it("keeps the dark class as a documented harness shim that nothing else reads", () => {
    const preview = read(".storybook/preview.tsx");
    expect(preview).toMatch(/root\.classList\.toggle\("dark"/);
    expect(preview).toMatch(/render README \(Theme on\s+\/\/ Storybook frames, parameters\.harness\.theme\)/);
    const readers = sources.filter((f) => /\.dark\b|\bdark:|classList\.(contains|add|toggle)\(\s*["']dark|classList\.contains|className=[^>]*["' ]dark["' ]/.test(read(f)));
    expect(readers).toEqual([]);
  });

  it("uses only the pour's tokens, or the case-open move's, for any transition or animation duration and curve", () => {
    const declared = sources.flatMap((f) =>
      [...read(f).matchAll(/\b(transition|animation)(?:-duration|-timing-function)?\s*:\s*([^;}]+)/g)].map((m) => `${f}: ${m[2]}`),
    );
    expect(declared.length).toBeGreaterThan(0);
    const loose = declared.filter((d) => {
      // A duration or delay of 0s is the reduced-motion reset, not a loose value.
      const value = d.split(": ").slice(1).join(": ").replace(/var\(--(?:(?:duration|ease)-(?:pour|spin)|(?:duration|ease)-case[\w-]*|case-[\w-]+)\)/g, "").replace(/^0s$/, "");
      return /\d+m?s\b|cubic-bezier|\bease\b|ease-|\blinear\b|\bsteps\(/.test(value);
    });
    expect(loose).toEqual([]);
    expect(sources.filter((f) => /@keyframes(?! case-(?:hold|slide|fade)\b| editor-spin\b| progress-sweep\b| social-trade(?:-back)?\b| anchor-run\b| seams-leave\b| board-(?:pour|dry)\b| sheet-(?:fall|lift|frost|clear|words|shrink|grow)\b)|\b(?:duration|delay|ease)-\d|\bduration-\[|\bease-\[|animate-/.test(read(f)))).toEqual([]);
  });
});

describe("story lines with reduced motion", () => {
  it("shrink together when the widest is wider than the frame, before the layout stops", () => {
    const story = readFileSync("components/home/HomeStory.tsx", "utf8");
    const still = story.match(/if \(reduced\.matches\) \{\s*trackEl[\s\S]*?return;/)![0];
    expect(still).toContain("const room = pinEl.clientWidth;");
    expect(still).toMatch(/if \(widest > room\)\s*listEl\.style\.setProperty\("--words-size"/);
  });
});

describe("the story's lines", () => {
  it("stand in the middle between the sentence's rule and the GitHub strip's", () => {
    const css = readFileSync("app/globals.css", "utf8");
    // The lower rule's own margin is part of the room under the lines, so it comes off their padding.
    const rule = css.match(/^\.home-rule \{[^}]*margin: (clamp\([^)]*\)) 0 0;/m)![1];
    const words = css.match(/^\.home-words \{[^}]*}/m)![0];
    expect(css.match(/^\.home-stage \{[^}]*}/m)![0]).toContain(`--rule-air: ${rule};`);
    // The fingerprint fills the stage, so half of that margin brings it to the middle too.
    expect(css.match(/^\.home-mark \{[^}]*}/m)![0]).toContain("top: calc(var(--rule-air) / 2);");
    expect(words).toContain("margin: calc(var(--story-air) + 0.01em) 0 0;");
    expect(words).toContain("padding: 0 0 calc(var(--story-air) - var(--rule-air) - 0.01em);");
    // A short page is made long enough to scroll to the story's end, where the two rules are in place.
    expect(css).toContain("min-height: calc(100vh - var(--pin-height, 100vh));");
    // On phones that margin is gone.
    expect(css).toMatch(/\.home-stage \{\s*--rule-air: 0px;\s*\}\s*\.home-words \{\s*--story-air: 21px;\s*\}\s*\.home-rest > \[data-wipe\]:first-child > \.home-rule \{\s*margin-top: 0;/);
  });
});

describe("scroll dot", () => {
  it("is parked on the center line of the page at every width", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css.match(/^\.home-dot \{[^}]*}/m)?.[0]).toMatch(/left: 50%;[\s\S]*margin-left: calc\(var\(--dot\) \/ -2\);/);
    expect(css).not.toMatch(/@media[^{]*\{\s*\.home-dot \{\s*left:/);
  });

  it("has a row of its own with reduced motion, where the story's lines stand from the start", () => {
    const css = readFileSync("app/globals.css", "utf8");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.home-pin \.home-dot-anchor \{\s*height: calc\(var\(--dot-top\) \+ 48px \+ 24px\);/);
  });
});
