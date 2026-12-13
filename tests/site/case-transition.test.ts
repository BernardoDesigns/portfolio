import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CASE_OPEN, drainProps, headlineName, morphProps, pourProps } from "../../components/case-transition";

const read = (file: string) => readFileSync(path.resolve(__dirname, "../..", file), "utf8");
const css = read("app/globals.css");
const rule = (selector: string) => css.match(new RegExp(`${selector.replace(/[.()*]/g, "\\$&")}[^{]*{[^}]*}`))?.[0] ?? "";

describe("case transition names", () => {
  it("makes a valid, stable CSS identifier from the title", () => {
    const name = headlineName("Field notes for researchers");
    expect(name).toMatch(/^case-[a-z0-9]+$/);
    expect(headlineName("Field notes for researchers")).toBe(name);
    expect(headlineName("Atlas")).not.toBe(name);
    expect(CASE_OPEN).toBe("case-open");
  });

  it("morphs only on case-open and pours in only on case-open", () => {
    expect(morphProps("Atlas")).toMatchObject({ name: headlineName("Atlas"), default: "none", share: { [CASE_OPEN]: "case-morph", default: "none" } });
    expect(drainProps).toEqual({ default: "none", exit: { [CASE_OPEN]: "case-drain", default: "none" } });
    expect(pourProps).toEqual({ default: "none", enter: { [CASE_OPEN]: "case-pour", default: "none" } });
  });
});

describe("where they are used", () => {
  it("has the row's link carry the type and the headline share the row's name", () => {
    const row = read("components/IndexRow.tsx");
    expect(row).toMatch(/transitionTypes=\{\[CASE_OPEN\]\}/);
    expect(row).toMatch(/<ViewTransition \{\.\.\.morphProps\(title\)\}>\s*<span className="index-title">/);
    expect(row).toMatch(/<ViewTransition \{\.\.\.drainProps\}>\s*<ul className="index-list">/);
    const header = read("components/blocks/CaseStudyHeader.tsx");
    expect(header).toMatch(/typeof title === "string"[\s\S]*<ViewTransition \{\.\.\.morphProps\(title\)\}>\s*<h1 style=/);
    expect(header).toMatch(/<ViewTransition \{\.\.\.pourProps\}>\s*<header className="case-header">/);
  });
});

describe("the stylesheet", () => {
  it("morphs the row's box and crossfades its snapshots over one pour", () => {
    for (const part of ["group", "image-pair", "old", "new"]) {
      expect(css).toMatch(new RegExp(`::view-transition-${part}\\(\\.case-morph\\)`));
    }
    expect(rule("::view-transition-group(.case-morph)")).toMatch(/animation-duration: var\(--duration-pour\);\s*animation-timing-function: var\(--ease-pour\);/);
    expect(css).toMatch(/::view-transition-group\(\.case-drain\)/);
    // The title grows: the row's type scales up and the headline's up from the row's size, both from the top left.
    expect(css).toMatch(/--case-grow: 0\.52;/);
    expect(rule("::view-transition-old(.case-morph)")).toMatch(/transform-origin: top left;/);
    expect(rule("@keyframes case-grow-out")).toMatch(/scale: calc\(1 \/ var\(--case-grow\)\);/);
    expect(rule("@keyframes case-grow-in")).toMatch(/scale: var\(--case-grow\);/);
  });

  it("pours the rest in after the morph: from 0 and 24px low, delayed a pour, filled backwards", () => {
    expect(rule("::view-transition-new(.case-pour)")).toMatch(/animation: case-pour var\(--duration-pour\) var\(--ease-pour\) var\(--duration-pour\) backwards;/);
    expect(rule("@keyframes case-pour")).toMatch(/opacity: 0;\s*translate: 0 24px;/);
  });

  it("holds every case study pseudo-element still under reduced motion", () => {
    const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) {\s*::view-transition-group\(\.case-morph\)[\s\S]*?}\s*}/)![0];
    expect(reduced).toMatch(/::view-transition-new\(\.case-pour\)/);
    expect(reduced).toMatch(/animation-duration: 0s;\s*animation-delay: 0s;/);
  });

  it("lets a click through the overlay", () => {
    expect(rule("::view-transition")).toMatch(/pointer-events: none;/);
  });
});
