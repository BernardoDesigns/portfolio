import { readFileSync } from "node:fs";
import path from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CaseStudyHeader } from "../../components/blocks/CaseStudyHeader";
import { headlineFit, longestWordEm } from "../../components/headline-fit";

const root = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(root, "app/globals.css"), "utf8").replace(/\s+/g, " ");
const source = readFileSync(path.join(root, "components/headline-fit.ts"), "utf8");

// The advances of Anton (2048 to the em), read from app/fonts/Anton-Latin.woff2: the widest part is what a line has to hold.
const em = (units: number) => units / 2048;
const word = (letters: string) => longestWordEm(letters);

describe("headline fit: the measure", () => {
  it("measures the longest word of a title in ems of Anton capitals", () => {
    // R 976 E 843 S 945 E 843 A 994 R 976 C 971 H 1022 E 843 R 976 S 945
    expect(longestWordEm("Field notes for researchers")).toBeCloseTo(em(976 + 843 + 945 + 843 + 994 + 976 + 971 + 1022 + 843 + 976 + 945), 6);
    expect(longestWordEm("Atlas")).toBeCloseTo(em(994 + 810 + 814 + 994 + 945), 6);
    expect(longestWordEm("Clinic scheduling")).toBeCloseTo(word("scheduling"), 6);
    // The 20-letter word is wider than a headline's share of a phone.
    expect(longestWordEm("Internationalization")).toBeGreaterThan(8);
  });

  it("breaks a hyphenated title after each hyphen and measures its widest part", () => {
    const parts = ["end-", "to-", "end"].map(word);
    expect(longestWordEm("end-to-end")).toBeCloseTo(Math.max(...parts), 6);
    expect(longestWordEm("end-to-end")).toBeLessThan(word("endtoend"));
    // The fixtures' longest title: REDESIGNING (11 letters) is its widest run, wider than EXPERIENCE.
    expect(longestWordEm("Redesigning the end-to-end onboarding experience for enterprise clinics")).toBeCloseTo(word("redesigning"), 6);
  });

  it("counts a character the table lacks at the one stated fallback advance", () => {
    expect(longestWordEm("É")).toBeCloseTo(em(1012), 6);
    expect(source).toMatch(/const FALLBACK_ADVANCE = 1012;/);
  });

  it("sets nothing for a title with no text, and adds the 1 percent margin otherwise", () => {
    expect(headlineFit("")).toBeUndefined();
    expect(headlineFit("Atlas")).toBeCloseTo(longestWordEm("Atlas") * 1.01, 3);
  });

  it("states where its table came from", () => {
    expect(source).toMatch(/Taken once from app\/fonts\/Anton-Latin\.woff2/);
  });
});

describe("headline fit: the header", () => {
  const base = { client: "C", role: "R", year: 2016, summary: null, cover: { src: "/c.png", alt: "", width: 1910, height: 1064 } };

  it("sets --headline-fit on the h1 of a string title, server-rendered", () => {
    const html = renderToStaticMarkup(createElement(CaseStudyHeader, { ...base, title: "Field notes for researchers" }));
    expect(html).toContain(`<h1 style="--headline-fit:${headlineFit("Field notes for researchers")}">`);
  });

  it("renders a title that is not a string through the headline slot, a plain h1 by default, with no style on the server", () => {
    const field = createElement("span", null, "Atlas") as unknown as string;
    expect(renderToStaticMarkup(createElement(CaseStudyHeader, { ...base, title: field }))).toContain("<h1><span>Atlas</span></h1>");
    const slotted = renderToStaticMarkup(createElement(CaseStudyHeader, { ...base, title: field, headline: (t) => createElement("h1", { id: "slot" }, t) }));
    expect(slotted).toContain('<h1 id="slot"><span>Atlas</span></h1>');
  });

  it("never imports the editor-only FitHeadline, so the public page ships none of it", () => {
    expect(readFileSync(path.join(root, "components/blocks/CaseStudyHeader.tsx"), "utf8")).not.toMatch(/FitHeadline"/);
  });

  it("keeps a non-breaking space inside its run", () => {
    expect(longestWordEm("Field notes")).toBeGreaterThan(longestWordEm("Field notes"));
  });
});

describe("headline fit: the stylesheet", () => {
  it("takes the smaller of --type-headline and the h1's width over --headline-fit, and falls back to --type-headline", () => {
    expect(css).toMatch(/\.case-header h1 \{[^}]*font-size: min\(var\(--type-headline\), calc\(var\(--headline-room\) \/ var\(--headline-fit, 1\)\)\);/);
    // The header is the size container, and the h1's width in it is 100cqw under 700px and 8 of 12 columns from 700px.
    expect(css).toMatch(/\.case-header \{ container-type: inline-size; --headline-room: 100cqw; \}/);
    expect(css).toMatch(/@media \(min-width: 700px\) \{ \.case-header \{ --headline-room: calc\(100cqw \* \(var\(--seam-columns\) - 4\) \/ var\(--seam-columns\)\); \} \}/);
  });

  it("breaks only at spaces and after hyphens, and adds no hyphen of its own", () => {
    const h1 = css.match(/\.case-header h1 \{[^}]*\}/)![0];
    expect(h1).toContain("overflow-wrap: normal;");
    expect(h1).toContain("hyphens: manual;");
    expect(h1).not.toContain("anywhere");
  });
});
