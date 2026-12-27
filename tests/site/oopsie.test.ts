import fs from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ConstructionPage } from "@/components/oopsie/ConstructionPage";
import { HOLD } from "@/components/home/ScrollDot";
import { DOOR } from "@/components/oopsie/door";
import { COLS, hasInk, INK, INKED, ROWS } from "@/components/oopsie/ink";
import { HiddenPage } from "@/components/oopsie/HiddenPage";
import { NotFoundPage } from "@/components/oopsie/NotFoundPage";
import { built, ENOUGH } from "@/components/oopsie/rubbing";
import { stepsFor } from "@/components/oopsie/shards";

const read = (file: string) => fs.readFileSync(file, "utf8");
const css = read("app/globals.css");
const own = css.slice(css.indexOf("==== Not found and Under construction ===="), css.indexOf("==== Photography ===="));
const lost = renderToStaticMarkup(createElement(NotFoundPage));
const closed = renderToStaticMarkup(createElement(ConstructionPage));

describe("the 404 page", () => {
  it("says it in one heading under the site's bar, with a way home and a button for the print", () => {
    expect(lost).toContain("<h1><span>Oopsie</span> <span>Not found</span></h1>");
    expect(lost).toContain("site-nav");
    expect(lost).toMatch(/<a class="btn" href="\/">Back to home<\/a>/);
    expect(lost).toMatch(/<button type="button" class="oops-press" aria-pressed="false">Press the print<\/button>/);
  });

  it("fetches the moving print only when it is on screen, because Next sends this page's script with every other page", () => {
    const stage = read("components/oopsie/NotFoundStage.tsx");
    expect(stage).toContain('import("./shards")');
    expect(stage).not.toMatch(/^import (?!type).*"\.\/(shards|tint|ink|rubbing)"/m);
  });
});

describe("the page a hidden page shows without the password", () => {
  it("is the 404's cousin: the same room, its own words, and a way to the password dialog at the same address, loaded whole", () => {
    const hidden = renderToStaticMarkup(createElement(HiddenPage));
    expect(hidden).toContain("<h1><span>Oopsie</span> <span>Page hidden</span></h1>");
    expect(hidden).toContain("site-nav");
    expect(hidden).toContain('<p class="oops-line">This one is for invited eyes.</p>');
    expect(hidden).toMatch(/<a href="\?password=1" class="btn">Enter password<\/a>/);
    expect(hidden).toMatch(/<button type="button" class="oops-press" aria-pressed="false">Press the print<\/button>/);
    expect(hidden).not.toContain("Back to home");
  });
});

describe("the Under Construction page", () => {
  it("holds the theme switch, the envelope so a visitor can still write (Bernardo, Dec 26, 2026), and the camera to photography (Dec 27, 2026) as the one way on", () => {
    expect(closed).toContain("theme-switch");
    const links = closed.match(/<a [^>]*>/g)!;
    expect(links).toHaveLength(2);
    expect(links[0]).toMatch(/^<a [^>]*href="\/photography"[^>]*>$/);
    expect(links[0]).toContain('aria-label="Photography"');
    expect(links[1]).toMatch(/^<a href="mailto:[^"]+" aria-label="Contact" class="icon-link">$/);
    // The envelope stands before the switch, one nav gap of ink apart, at every width: no plus here.
    expect(closed).toMatch(/<header><ul class="social-row"><li data-glyph="flickr">[\s\S]*?<\/li><li data-glyph="email">[\s\S]*?<\/li><\/ul><button[^>]*class="theme-switch"/);
    expect(closed).not.toContain("social-menu");
    expect(css).toMatch(/\.build > header \{[^}]*align-items: center;[^}]*gap: var\(--nav-gap\);/);
    expect(css).toMatch(/\.build > header > \.theme-switch \{\s*margin-inline: -4\.5px;\s*\}/);
    expect(closed).not.toContain("site-nav");
    expect(closed).toContain("<h1>Site under construction</h1>");
    expect(closed).toContain("Be back soon");
  });

  it("lets a finger held still on the print into the editor, with home's own hold and ring (Bernardo, Dec 24, 2026)", () => {
    // Home's numbers, so the two holds feel like one. The wait is the door's own: a rub never flashes pink.
    expect({ ms: DOOR.ms, drain: DOOR.drain, slop: DOOR.slop, to: DOOR.to }).toEqual({ ms: HOLD.ms, drain: HOLD.drain, slop: HOLD.slop, to: HOLD.to });
    expect(DOOR.wait).toBe(250);
    expect(closed).toContain('<span class="build-hold" aria-hidden="true"></span>');
    const ring = css.match(/\.build-hold::after \{([^}]*)\}/)![1];
    expect(ring).toContain("inset: -56px;");
    expect(ring).toContain("mask: radial-gradient(circle, transparent 39.5px, var(--fg) 40px);");
    expect(ring).toContain("background: conic-gradient(var(--color-signal) calc(var(--held, 0) * 1turn), color-mix(in srgb, var(--color-signal) 25%, transparent) 0);");
    expect(css.match(/\.build-hold \{([^}]*)\}/)![1]).toContain("pointer-events: none;");
    const door = read("components/oopsie/door.ts");
    // A mouse keeps the keyboard shortcut, as on home, and a long press brings up no menu.
    expect(door).toContain('if (event.pointerType === "mouse" || !event.isPrimary) return release();');
    expect(door).toContain('print.addEventListener("contextmenu", noMenu);');
    // The page ships no part of home's dot for it.
    expect(door).not.toMatch(/^import /m);
    expect(css.match(/\.build-print \{([^}]*)\}/)![1]).toContain("-webkit-touch-callout: none;");
  });

  it("is kept out of search", () => {
    expect(read("app/(site)/under-construction/page.tsx")).toContain("robots: { index: false, follow: false }");
  });
});

describe("the print", () => {
  it("knows where the mark has ink: one bit per cell, in the middle and not in the corners", () => {
    expect(INK).toHaveLength(COLS * ROWS);
    expect(INKED).toBeGreaterThan(INK.length / 2);
    expect(hasInk(0.5, 0.5)).toBe(true);
    expect([hasInk(0.01, 0.01), hasInk(0.99, 0.01), hasInk(-0.1, 0.5), hasInk(0.5, 1)]).toEqual([false, false, false, false]);
  });

  it("counts as built a little before the last speck, and never past whole", () => {
    expect(built(0)).toBe(0);
    expect(built(INKED * ENOUGH)).toBe(1);
    expect(built(INKED)).toBe(1);
  });

  it("always steps at least once, even when a frame's clock reads earlier than the press, and never catches up by a jump", () => {
    expect([-20, 0, 16, 50, 9000].map(stepsFor)).toEqual([1, 1, 1, 3, 4]);
  });

  it("starts nothing by itself: no animation in the styles, and no travel under reduced motion", () => {
    expect(own).not.toMatch(/animation|@keyframes/);
    expect(own).toMatch(/@media \(prefers-reduced-motion: reduce\) {\s*\.oops-room > h1,\s*\.oops-press::after,\s*\.btn\.build-again,\s*\.build-again::before {\s*transition: none;/);
  });

  it("Start over is the site's button and pours full under the pointer", () => {
    expect(read("components/oopsie/ConstructionStage.tsx")).toContain('className="btn build-again"');
    expect(own).toMatch(/\.build-again::before {[^}]*transform: scaleY\(0\);[^}]*transition: transform var\(--duration-pour\) var\(--ease-pour\);/);
    expect(own).toMatch(/@media \(hover: hover\) {\s*\.build-again:hover {\s*--row-t: 1;\s*}\s*\.build-again:hover::before {\s*transform: scaleY\(1\);/);
  });
});
