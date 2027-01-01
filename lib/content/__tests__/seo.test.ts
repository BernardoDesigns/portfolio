import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import robots from "../../../app/robots";
import { getCaseStudy, listPublicCaseStudies } from "../repo";
import type { CaseStudy } from "../schema";
import { DESCRIPTION, DESCRIPTION_MAX, HOME_TITLE, SITE_URL, TITLE_TEMPLATE, WORK_DESCRIPTION, addressOf, cutToFit, describeStudy, homeGraph, jsonLdText, photographyDescription, sitemapOf, studyGraph } from "../seo";

// What a search engine is told (Bernardo, Jan 1, 2027). docs/specs/seo.md. Every ugly case is a copy of a sample:
// no file under content/ changes, and a publish never fails this.
type Props = CaseStudy["root"]["props"];

/** A copy of a sample under its own slug, with some of its header fields changed. */
function copy(slug: string, props: Partial<Props> = {}, from = "sample-field-notes"): CaseStudy {
  const doc = structuredClone(getCaseStudy(from)!);
  return { ...doc, slug, root: { props: { ...doc.root.props, ...props } } };
}

/** A summary of these paragraphs, as the editor stores one. */
const summary = (...paragraphs: string[]) => ({ type: "doc", content: paragraphs.map((text) => ({ type: "paragraph", content: text ? [{ type: "text", text }] : [] })) }) as Props["summary"];
const noSeo = { title: "", description: "", ogImage: null } as Props["seo"];

describe("the site's address and its fixed words", () => {
  it("is the address the root layout gives every picture, so the two never part", () => {
    expect(fs.readFileSync(path.resolve(__dirname, "../../../app/layout.tsx"), "utf8")).toContain(`metadataBase: new URL("${SITE_URL}")`);
    expect(addressOf("/")).toBe("https://bernardodesigns.com");
    expect(addressOf("/work/a-study")).toBe("https://bernardodesigns.com/work/a-study");
  });

  it("says the words the spec fixed", () => {
    expect(HOME_TITLE).toBe("Bernardo Garcia, Principal Product Designer");
    expect(TITLE_TEMPLATE.replace("%s", "Work")).toBe("Work | Bernardo Garcia");
    expect(WORK_DESCRIPTION).toBe("Case studies by Bernardo Garcia, a principal product designer working across AI products, design systems and code.");
    expect(photographyDescription()).toBe("Photographs by Bernardo Garcia.");
    expect(photographyDescription("  ")).toBe("Photographs by Bernardo Garcia.");
    expect(photographyDescription(" I take long walks and notice things. ")).toBe("Photographs by Bernardo Garcia. I take long walks and notice things.");
    // A later page names its number, and never the sentence.
    expect(photographyDescription("I take long walks.", 2)).toBe("Photographs by Bernardo Garcia, page 2.");
  });
});

describe("a study's description", () => {
  const SHORT = "A field tool for researchers. It keeps notes where the work is.";
  const FIRST = "Researchers lost a third of their notes between the field and the desk.";
  const SECOND = "We rebuilt capture so that a note is saved the moment it is typed.";
  const THIRD = "Six teams took it up in the first month.";
  const LONG_SENTENCE = `${Array.from({ length: 40 }, (_, at) => `word${at}`).join(" ")}.`;

  it("is the one he stored, trimmed, and never cut", () => {
    expect(describeStudy(copy("a").root.props)).toBe("Placeholder description for the field notes sample.");
    const stored = `  ${"Stored words. ".repeat(20)} `;
    expect(stored.trim().length).toBeGreaterThan(DESCRIPTION_MAX);
    expect(describeStudy(copy("a", { seo: { ...noSeo, description: stored } }).root.props)).toBe(stored.trim());
  });

  it("is the summary's plain words when he stored none, whole when they fit", () => {
    expect(describeStudy(copy("a", { seo: noSeo }).root.props)).toBe("Placeholder case study covering the media blocks: video, before and after, and spacing.");
    expect(describeStudy(copy("a", { seo: noSeo, summary: summary("A field tool for researchers.", "It keeps notes where the work is.") }).root.props)).toBe(SHORT);
    // Exactly at the limit is not cut.
    const exact = `${"x".repeat(DESCRIPTION_MAX - 1)}.`;
    expect(cutToFit(exact)).toBe(exact);
  });

  it("past 160 characters keeps whole sentences while they fit", () => {
    const words = `${FIRST} ${SECOND} ${THIRD}`;
    expect(words.length).toBeGreaterThan(DESCRIPTION_MAX);
    expect(`${FIRST} ${SECOND}`.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(describeStudy(copy("a", { seo: noSeo, summary: summary(words) }).root.props)).toBe(`${FIRST} ${SECOND}`);
    // Two sentences of 160 characters in all fit, and of 161 the second goes.
    const one = `${"a".repeat(78)}.`;
    expect(cutToFit(`${one} ${"b".repeat(79)}. More.`)).toBe(`${one} ${"b".repeat(79)}.`);
    expect(cutToFit(`${one} ${"b".repeat(80)}. More.`)).toBe(one);
    // A stop inside a number or an address is no sentence's end, and a closing quote stays with its sentence.
    const quoted = `He called it “version 2.5 of bernardodesigns.com.” ${"Then the team wrote a great deal more about it. ".repeat(4)}`;
    expect(cutToFit(quoted, 60)).toBe("He called it “version 2.5 of bernardodesigns.com.”");
  });

  it("whose first sentence alone is too long keeps whole words and ends in …, within the limit", () => {
    expect(LONG_SENTENCE.length).toBeGreaterThan(DESCRIPTION_MAX);
    const cut = describeStudy(copy("a", { seo: noSeo, summary: summary(LONG_SENTENCE) }).root.props)!;
    expect(cut.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
    expect(cut.endsWith("…")).toBe(true);
    // Every word in it is a whole word of the sentence, in order from its start.
    const kept = cut.slice(0, -1);
    expect(LONG_SENTENCE.startsWith(`${kept} `)).toBe(true);
    expect(kept).toMatch(/word\d+$/);
    // No comma or space is left hanging before the mark, and one word with no break is cut itself.
    expect(cutToFit("one two, three four", 9)).toBe("one two…");
    expect(cutToFit("x".repeat(300))).toBe(`${"x".repeat(DESCRIPTION_MAX - 1)}…`);
  });

  it("is nothing at all for a study with no words, so its page keeps the site's sentence", () => {
    for (const empty of [summary(), summary(""), summary("   ")]) expect(describeStudy(copy("a", { seo: noSeo, summary: empty }).root.props)).toBeUndefined();
    expect(describeStudy(copy("a", { seo: { ...noSeo, description: "   " }, summary: summary("") }).root.props)).toBeUndefined();
  });
});

describe("structured data", () => {
  const SAME_AS = ["https://github.com/BernardoDesigns", "https://www.linkedin.com/in/bernardodesigns/", "https://www.flickr.com/photos/76783207@N05"];
  const read = (graph: Parameters<typeof jsonLdText>[0]) => JSON.parse(jsonLdText(graph));

  it("home: the site, and a profile page about him, with no image", () => {
    expect(read(homeGraph(SAME_AS))).toEqual({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", "@id": "https://bernardodesigns.com/#website", name: "Bernardo Garcia", alternateName: ["Bernardo Designs", "bernardodesigns.com"], url: "https://bernardodesigns.com" },
        {
          "@type": "ProfilePage",
          mainEntity: { "@type": "Person", "@id": "https://bernardodesigns.com/#person", name: "Bernardo Garcia", jobTitle: "Principal Product Designer", url: "https://bernardodesigns.com", description: DESCRIPTION, sameAs: SAME_AS },
        },
      ],
    });
    expect(jsonLdText(homeGraph(SAME_AS))).not.toMatch(/image/i);
  });

  it("a study: the article under its own headline, by him and part of the site, and the way down to it", () => {
    const study = copy("a-study", { labels: ["Designed for AI", "Research"] });
    expect(read(studyGraph(study))["@graph"]).toEqual([
      {
        "@type": "Article",
        // Its own headline, not the search title it also stores.
        headline: "Sample: A field notes app for researchers",
        description: "Placeholder description for the field notes sample.",
        url: "https://bernardodesigns.com/work/a-study",
        dateModified: "2026-12-09T18:00:00Z",
        keywords: ["Designed for AI", "Research"],
        author: { "@type": "Person", "@id": "https://bernardodesigns.com/#person", name: "Bernardo Garcia", url: "https://bernardodesigns.com" },
        isPartOf: { "@id": "https://bernardodesigns.com/#website" },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: "https://bernardodesigns.com" },
          { "@type": "ListItem", position: 2, name: "Work", item: "https://bernardodesigns.com/work" },
          { "@type": "ListItem", position: 3, name: "Sample: A field notes app for researchers", item: "https://bernardodesigns.com/work/a-study" },
        ],
      },
    ]);
  });

  it("a study with no labels has no keywords, and one with no words has no description", () => {
    const [bare] = studyGraph(copy("a-study", { labels: undefined, seo: noSeo, summary: summary("") }));
    expect(bare).not.toHaveProperty("keywords");
    expect(bare).not.toHaveProperty("description");
    expect(studyGraph(copy("a-study", { labels: [] }))[0]).not.toHaveProperty("keywords");
  });

  it("never lets a title close the script: every < is written as its escape, and reads back as it was", () => {
    const hostile = '</script><script>alert("x")</script><!-- <b>';
    const graph = studyGraph(copy("a-study", { title: hostile, labels: ["<i>"], seo: { ...noSeo, description: "a < b" } }));
    const text = jsonLdText(graph);
    expect(text).not.toContain("<");
    expect(text).toContain("\\u003c/script>");
    const [article, crumbs] = JSON.parse(text)["@graph"];
    expect([article.headline, article.keywords, article.description]).toEqual([hostile, ["<i>"], "a < b"]);
    expect(crumbs.itemListElement[2].name).toBe(hostile);
  });
});

describe("the sitemap", () => {
  /** A folder of studies made for the test: two public copies of the samples, and a hidden copy of one. */
  function folder() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "seo-"));
    const put = (study: CaseStudy) => fs.writeFileSync(path.join(dir, `${study.slug}.json`), JSON.stringify(study));
    put({ ...copy("seo-open", { order: 1 }), updatedAt: "2027-01-01T10:00:00Z" });
    put(copy("seo-clinic", { order: 2 }, "sample-clinic-scheduling"));
    put(copy("seo-hidden", { order: 0, hidden: true }));
    return dir;
  }
  const urls = (entries: ReturnType<typeof sitemapOf>) => entries.map(({ url }) => url);

  it("lists home, the work list, each public study with the day it last changed, and photography: whole addresses, nothing else", () => {
    expect(sitemapOf(listPublicCaseStudies(folder()), [], true)).toEqual([
      { url: "https://bernardodesigns.com" },
      { url: "https://bernardodesigns.com/work" },
      { url: "https://bernardodesigns.com/work/seo-open", lastModified: "2027-01-01T10:00:00Z" },
      { url: "https://bernardodesigns.com/work/seo-clinic", lastModified: "2026-12-09T18:00:00Z" },
      { url: "https://bernardodesigns.com/photography" },
    ]);
  });

  it("never names a hidden study: the public list leaves it out, and so does the sitemap, whatever list it is handed", () => {
    const dir = folder();
    expect(urls(sitemapOf(listPublicCaseStudies(dir), [], true)).join(" ")).not.toContain("seo-hidden");
    // Handed the hidden copy itself, as a list that forgot to leave it out would.
    const handed = sitemapOf([copy("seo-open"), copy("seo-hidden", { hidden: true }), copy("seo-unpublished", { hidden: true, offSite: true })], [], true);
    expect(urls(handed)).toEqual(["https://bernardodesigns.com", "https://bernardodesigns.com/work", "https://bernardodesigns.com/work/seo-open", "https://bernardodesigns.com/photography"]);
  });

  it("never names a study site.json lists as locked, whatever file sits beside its card", () => {
    const listed = urls(sitemapOf(listPublicCaseStudies(folder()), ["seo-clinic", "seo-card-alone"], true));
    expect(listed).toContain("https://bernardodesigns.com/work/seo-open");
    expect(listed.join(" ")).not.toMatch(/seo-clinic|seo-card-alone/);
  });

  it("leaves photography out while that page is hidden, and nothing else with it", () => {
    const shown = urls(sitemapOf(listPublicCaseStudies(folder()), [], true));
    const hidden = urls(sitemapOf(listPublicCaseStudies(folder()), [], false));
    expect(hidden.join(" ")).not.toContain("photography");
    expect(hidden).toEqual(shown.slice(0, -1));
  });

  it("holds this repo's own studies as the build will list them: none of them hidden", () => {
    const told = urls(sitemapOf(listPublicCaseStudies(), [], true));
    for (const file of fs.readdirSync("content/case-studies").filter((name) => name.endsWith(".json"))) {
      const study = JSON.parse(fs.readFileSync(path.join("content/case-studies", file), "utf8"));
      if (study.root.props.hidden) expect(told).not.toContain(`https://bernardodesigns.com/work/${study.slug}`);
    }
    expect(told).toContain("https://bernardodesigns.com/work/sample-field-notes");
  });
});

describe("robots.txt", () => {
  it("allows everything but the API, names the sitemap, and names no page that is hidden, locked or the editor's", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", allow: "/", disallow: "/api/" }, sitemap: "https://bernardodesigns.com/sitemap.xml" });
    expect(JSON.stringify(robots())).not.toMatch(/edit|work|photography/);
  });
});
