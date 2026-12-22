import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import * as transition from "../../components/case-transition";

const { CASE_OPEN, drainProps, pourProps, studyProps } = transition;
const read = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");
const css = read("app/globals.css");
const squashed = css.replace(/\s+/g, " ");
const rule = (selector: string) => squashed.match(new RegExp(`${selector.replace(/[.()*:>]/g, "\\$&")} \\{[^}]*\\}`))?.[0] ?? "";

describe("case transition", () => {
  it("drains the list and enters the header on case-open only, with no row-to-headline pairing", () => {
    expect(CASE_OPEN).toBe("case-open");
    expect(drainProps).toEqual({ default: "none", exit: { [CASE_OPEN]: "case-drain", default: "none" } });
    expect(pourProps).toEqual({ default: "none", enter: { [CASE_OPEN]: "case-pour", default: "none" } });
    expect(Object.keys(transition).sort()).toEqual(["CASE_OPEN", "drainProps", "pourProps", "studyProps"]);
    expect(studyProps).toEqual({ ...pourProps, exit: drainProps.exit });
  });
});

describe("where it is used", () => {
  it("has the row's link carry the type, the list drain, and the header enter, with no name on the title or the headline", () => {
    const row = read("components/IndexRow.tsx");
    expect(row).toMatch(/transitionTypes=\{\[CASE_OPEN\]\}/);
    expect(row).toMatch(/<ViewTransition \{\.\.\.drainProps\}>\s*<ul className="index-list">/);
    expect(row.match(/<ViewTransition/g)).toHaveLength(1);
    const header = read("components/blocks/CaseStudyHeader.tsx");
    expect(header).toMatch(/<ViewTransition \{\.\.\.pourProps\}>\s*<header className="case-header">/);
    expect(header.match(/<ViewTransition/g)).toHaveLength(1);
  });
});

describe("on a real route change", () => {
  // React runs an enter or an exit only for a boundary that no host element mounting or unmounting with it wraps, so on a
  // navigation the boundaries sit outside each route's <main>; the ones in IndexList and CaseStudyHeader serve the story.
  it("enters the case study route and drains home, each boundary outside its <main>", () => {
    expect(read("app/(site)/work/[slug]/layout.tsx")).toMatch(/<CaseShell>\s*<ViewTransition \{\.\.\.studyProps\}>\s*<main className=\{`case-study/);
    expect(read("app/(site)/page.tsx")).toMatch(/return \(\s*<ViewTransition \{\.\.\.drainProps\}>\s*<main>/);
  });
});

describe("from the rows that end a case study", () => {
  it("opens the next study as a home row does, from the row and from the phone's dock, and plainly in edit mode", () => {
    expect(read("components/case/CaseNeighbours.tsx")).toContain("transitionTypes={editing ? undefined : [CASE_OPEN]}");
    expect(read("components/home/IndexDock.tsx")).toContain("transitionTypes={[CASE_OPEN]}");
  });
});

describe("the stylesheet: Bernardo's values of Dec 13, 2026", () => {
  it("sets the slide, the wait, the fades and the curve", () => {
    for (const value of ["--case-slide: 48px;", "--case-wait: 340ms;", "--duration-case-slide: 770ms;", "--duration-case-fade: 450ms;", "--case-rest-lag: 120ms;", "--duration-case-rest: 430ms;", "--ease-case: cubic-bezier(0.1, 0.9, 0.2, 1);", "--ease-case-fade: linear;", "--ease-case-rest: ease-out;"]) {
      expect(squashed).toContain(value);
    }
  });

  it("slides the headline in from the left of its place while it fades, after the wait, only during case-open", () => {
    expect(rule(":root:active-view-transition-type(case-open) .case-header > h1")).toContain(
      "animation: case-slide var(--duration-case-slide) var(--ease-case) var(--case-wait) both, case-fade var(--duration-case-fade) var(--ease-case-fade) var(--case-wait) both;",
    );
    expect(squashed).toMatch(/@keyframes case-slide \{ from \{ translate: calc\(var\(--case-slide\) \* -1\) 0; \} \}/);
    expect(squashed).toMatch(/@keyframes case-fade \{ from \{ opacity: 0; \} \}/);
  });

  it("fades the rest of the header in 120ms after the headline starts", () => {
    expect(rule(":root:active-view-transition-type(case-open) .case-header > :not(h1), :root:active-view-transition-type(case-open) .case-header > picture > img")).toContain(
      "animation: case-fade var(--duration-case-rest) var(--ease-case-rest) calc(var(--case-wait) + var(--case-rest-lag)) both;",
    );
  });

  it("holds the header's group for the wait plus the slide, so the move ends before the transition does, and drains over a pour", () => {
    expect(rule("::view-transition-new(.case-pour)")).toContain("animation: case-hold calc(var(--case-wait) + var(--duration-case-slide)) var(--ease-case-fade) both;");
    expect(squashed).toMatch(/::view-transition-group\(\.case-drain\), ::view-transition-old\(\.case-drain\) \{ animation-duration: var\(--duration-pour\); animation-timing-function: var\(--ease-pour\); \}/);
    expect(css).not.toMatch(/case-morph|case-grow/);
  });

  it("plays none of it under reduced motion", () => {
    expect(squashed).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{ ::view-transition-group\(\.case-drain\), ::view-transition-old\(\.case-drain\), ::view-transition-new\(\.case-pour\), :root:active-view-transition-type\(case-open\) \.case-header > h1, :root:active-view-transition-type\(case-open\) \.case-header > :not\(h1\), :root:active-view-transition-type\(case-open\) \.case-header > picture > img \{ animation: none; \} \}/,
    );
  });

  it("lets a click through the overlay", () => {
    expect(rule("::view-transition")).toMatch(/pointer-events: none;/);
  });
});
