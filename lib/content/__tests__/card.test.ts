import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { cardOf, cardsIn, itemOf, lockedItem, parseCard, plainText } from "../card";
import { getCaseStudy, listIndex, listStaticSlugs, lockedCardSlugs } from "../repo";
import { ContentError, type CaseStudy } from "../schema";
import { parseSiteSettings } from "../site";

const CARD = { slug: "big-client", title: "Big client, redesigned", client: "Big Client", role: "Lead designer", year: 2026, summary: "How a team of six rebuilt the checkout." };
/** Words that only the body, the cover, the tags or the SEO fields hold: none may be in a card. */
const BODY_ONLY = "BODY-ONLY-7f3a";

function study(slug = "big-client"): CaseStudy {
  const doc = structuredClone(getCaseStudy("sample-field-notes")!);
  doc.slug = slug;
  doc.root.props = {
    ...doc.root.props,
    title: CARD.title,
    client: CARD.client,
    role: CARD.role,
    year: CARD.year,
    hidden: false,
    tags: [`tag ${BODY_ONLY}`],
    seo: { title: `seo ${BODY_ONLY}`, description: `seo ${BODY_ONLY}`, ogImage: null },
    cover: { ...doc.root.props.cover, alt: `cover ${BODY_ONLY}` },
    summary: {
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "How a team of six " }, { type: "text", text: "rebuilt", marks: [{ type: "link", attrs: { href: `https://example.com/${BODY_ONLY}` } }] }, { type: "text", text: " the checkout." }] },
      ],
    } as CaseStudy["root"]["props"]["summary"],
  };
  doc.content = [{ type: "RichText", props: { id: "text-1", doc: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: `body ${BODY_ONLY}` }] }] } } }] as CaseStudy["content"];
  return doc;
}

describe("a locked study's labels", () => {
  it("ride on its card when it has any, and on its index row", () => {
    const doc = study();
    expect(cardOf(doc)).not.toHaveProperty("labels");
    doc.root.props.labels = ["Designed for AI"];
    expect(cardOf(doc)).toEqual({ ...CARD, labels: ["Designed for AI"] });
    expect(parseCard({ ...CARD, labels: ["Designed for AI"] })).toEqual({ ...CARD, labels: ["Designed for AI"] });
    expect(lockedItem({ ...CARD, labels: ["Designed for AI"] }).labels).toEqual(["Designed for AI"]);
    for (const bad of [[], "Designed for AI", [1], [""], ["a", "A"], ["one", "two", "three", "four"], ["x".repeat(33)], ["two\nlines"]]) {
      expect(() => parseCard({ ...CARD, labels: bad })).toThrow(/labels: must be a short list of labels/);
    }
  });
});

describe("a locked study's card", () => {
  it("holds the six fields its preview shows and nothing else of the study", () => {
    const card = cardOf(study());
    expect(card).toEqual(CARD);
    expect(Object.keys(card).sort()).toEqual(["client", "role", "slug", "summary", "title", "year"]);
    expect(JSON.stringify(card)).not.toContain(BODY_ONLY);
  });

  it("carries the summary as its words alone: no marks, no link address, no markup", () => {
    expect(cardOf(study()).summary).toBe("How a team of six rebuilt the checkout.");
    expect(plainText({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "One" }, { type: "hardBreak" }, { type: "text", text: "two." }] }, { type: "paragraph", content: [{ type: "text", text: "Three." }] }] })).toBe("One two. Three.");
    expect(plainText(null)).toBe("");
  });

  it("takes nothing along that a doc holds beside its schema's fields", () => {
    const doc = study() as CaseStudy & { secret?: string };
    doc.secret = BODY_ONLY;
    (doc.root.props as Record<string, unknown>).internalNote = BODY_ONLY;
    expect(JSON.stringify(cardOf(doc))).not.toContain(BODY_ONLY);
  });

  it("is checked on the way in and out: a seventh field, a missing one or a wrong kind is refused by name", () => {
    expect(parseCard(CARD)).toEqual(CARD);
    expect(() => parseCard({ ...CARD, cover: "x" })).toThrow(/cover: a locked study's card holds only slug, title, client, role, year, summary/);
    expect(() => parseCard({ ...CARD, tags: [] })).toThrow(ContentError);
    expect(() => parseCard({ ...CARD, summary: { type: "doc" } })).toThrow(/summary: must be text/);
    expect(() => parseCard({ ...CARD, year: 2026.5 })).toThrow(/year/);
    expect(() => parseCard({ ...CARD, slug: "Not A Slug" })).toThrow(/slug/);
    const { title: _title, ...untitled } = CARD;
    expect(() => parseCard(untitled)).toThrow(/title: must be text/);
    for (const bad of [null, "card", [CARD]]) expect(() => parseCard(bad)).toThrow(ContentError);
  });

  it("is read from site.json's locked list, one per slug, and a file without the list has none", () => {
    expect(cardsIn(null)).toEqual([]);
    expect(cardsIn(JSON.stringify({ schemaVersion: 1, reel: [] }))).toEqual([]);
    expect(cardsIn(JSON.stringify({ locked: [CARD, { ...CARD, title: "Said twice" }] }))).toEqual([{ ...CARD, title: "Said twice" }]);
    expect(() => cardsIn(JSON.stringify({ locked: { [CARD.slug]: CARD } }))).toThrow(ContentError);
    expect(() => cardsIn(JSON.stringify({ locked: [{ ...CARD, body: "x" }] }))).toThrow(ContentError);
  });
});

describe("site.json's locked list at build time", () => {
  const site = (locked: unknown) => ({ schemaVersion: 1, reel: [], locked });

  it("passes a list of cards, and fails the build on anything more than the six fields", () => {
    expect(parseSiteSettings(site([CARD]), { source: "site.json", publicSlugs: [] }).locked).toEqual([CARD]);
    expect(parseSiteSettings({ schemaVersion: 1, reel: [] }, { source: "site.json", publicSlugs: [] }).locked).toBeUndefined();
    for (const bad of [{ ...CARD, cover: "x" }, { ...CARD, tags: [] }, { ...CARD, summary: {} }, { ...CARD, slug: "../x" }, { slug: CARD.slug }]) {
      expect(() => parseSiteSettings(site([bad]), { source: "site.json", publicSlugs: [] })).toThrow(ContentError);
    }
  });

  it("this repo's own site.json lists no locked study that is also a file, and prerenders none", () => {
    const carded = lockedCardSlugs();
    for (const slug of carded) expect(listStaticSlugs()).not.toContain(slug);
    expect(listStaticSlugs("content/case-studies", ["sample-field-notes"])).not.toContain("sample-field-notes");
    expect(listStaticSlugs("content/case-studies", [])).toContain("sample-field-notes");
  });
});

describe("the index as visitors see it", () => {
  /** A folder of studies made for the test: two public ones and a hidden one. */
  function folder() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "index-"));
    const put = (slug: string, order: number, hidden = false) => {
      const doc = study(slug);
      doc.root.props = { ...doc.root.props, title: `Study ${slug}`, order, hidden };
      fs.writeFileSync(path.join(dir, `${slug}.json`), JSON.stringify(doc));
    };
    put("alpha", 1);
    put("beta", 2);
    put("hidden-one", 0, true);
    return dir;
  }

  it("lists public studies and locked cards in one order, the locked ones marked, hidden ones left out", () => {
    const rows = listIndex([CARD], folder(), ["beta", "big-client", "alpha"]);
    expect(rows.map(({ slug, locked }) => [slug, locked])).toEqual([["beta", false], ["big-client", true], ["alpha", false]]);
    expect(rows[1]).toEqual({ ...CARD, tags: [], locked: true });
  });

  it("puts a card the order doesn't name after the studies, and lists a slug with both a file and a card once, as locked", () => {
    expect(listIndex([CARD], folder(), []).map(({ slug }) => slug)).toEqual(["alpha", "beta", "big-client"]);
    const both = listIndex([{ ...CARD, slug: "alpha" }], folder(), ["alpha", "beta"]);
    expect(both.map(({ slug, locked }) => [slug, locked])).toEqual([["alpha", true], ["beta", false]]);
    expect(both[0].title).toBe(CARD.title);
  });

  it("gives a public study's row its own six fields and its tags, and a card's row no tags at all", () => {
    expect(itemOf(study())).toEqual({ ...CARD, tags: [`tag ${BODY_ONLY}`], locked: false });
    expect(lockedItem(CARD)).toEqual({ ...CARD, tags: [], locked: true });
  });
});
