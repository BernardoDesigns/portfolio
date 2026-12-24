import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseCaseStudy } from "../schema";
import { figmaCard, figmaEmbedSrc, figmaLinkFrom, isFigmaLink, unframedFigmaProduct } from "../figma";
import { CURRENT_SCHEMA_VERSION, migrate } from "../migrations";

describe("Figma links", () => {
  it("takes share links to a prototype, file, board or deck, on figma.com over https only", () => {
    for (const link of [
      "https://www.figma.com/proto/AbC123/Checkout?node-id=1-2&starting-point-node-id=1%3A2",
      "https://www.figma.com/design/AbC123/Checkout",
      "https://www.figma.com/file/AbC123/Old-name",
      "https://www.figma.com/board/AbC123/Map",
      "https://embed.figma.com/proto/AbC123/Checkout?embed-host=x",
    ])
      expect(isFigmaLink(link), link).toBe(true);
    for (const link of [
      "",
      "http://www.figma.com/proto/AbC123/Checkout",
      "https://figma.com.evil.example/proto/AbC123/x",
      "https://evil.example/www.figma.com/proto/AbC123",
      "https://user@www.figma.com/proto/AbC123/x",
      "https://www.figma.com/community/file/123",
      "https://www.figma.com/proto/",
      "javascript:alert(1)",
      '<iframe src="https://www.figma.com/proto/AbC123/x"></iframe>',
    ])
      expect(isFigmaLink(link), link).toBe(false);
  });

  it("frames Figma's embed host, fitted inside the frame, keeping only where the link opens", () => {
    const src = new URL(figmaEmbedSrc("https://www.figma.com/proto/AbC123/Checkout?node-id=1-2&starting-point-node-id=1%3A2&t=secret&scaling=min-zoom")!);
    expect(src.origin + src.pathname).toBe("https://embed.figma.com/proto/AbC123/Checkout");
    expect(Object.fromEntries(src.searchParams)).toEqual({
      "node-id": "1-2",
      "starting-point-node-id": "1:2",
      "embed-host": "portfolio",
      footer: "false",
      "viewport-controls": "false",
      scaling: "contain",
      "content-scaling": "fixed",
      "hotspot-hints": "false",
    });
    expect(figmaEmbedSrc("https://www.figma.com/file/AbC123/Old")).toMatch(/^https:\/\/embed\.figma\.com\/design\/AbC123\/Old\?/);
    expect(figmaEmbedSrc("https://vimeo.com/1")).toBeUndefined();
  });
});

describe("v4: a Divider and a Spacer keep their size in pixels", () => {
  const doc = (version: number, content: unknown[]) => ({ schemaVersion: version, content, zones: { a: content }, root: { props: {} } });
  it("turns Small, Medium and Large into the room they were, and leaves the rest alone", () => {
    const text = { type: "RichText", props: { id: "t", doc: { type: "doc", content: [] }, placement: { start: 3, span: 7 } } };
    const out = migrate(
      doc(3, [
        { type: "Divider", props: { id: "d1", size: "sm" } },
        { type: "Divider", props: { id: "d2", size: "lg" } },
        { type: "Spacer", props: { id: "s1", size: "md" } },
        { type: "Spacer", props: { id: "s2" } },
        text,
      ]),
    );
    const want = [
      { type: "Divider", props: { space: 32, id: "d1" } },
      { type: "Divider", props: { space: 96, id: "d2" } },
      { type: "Spacer", props: { height: 48, id: "s1" } },
      { type: "Spacer", props: { height: 48, id: "s2" } },
      text,
    ];
    expect(out.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(out.content).toEqual(want);
    expect((out.zones as { a: unknown }).a).toEqual(want);
  });

  it("leaves a v4 doc as it is", () => {
    const now = doc(4, [{ type: "Divider", props: { id: "d", space: 40, placement: { start: 3, span: 6 } } }]);
    expect(migrate(now)).toEqual(now);
  });
});

describe("the Embed block", () => {
  const study = (props: Record<string, unknown>, mode: "draft" | "publish") => {
    const doc = JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../content/case-studies/sample-clinic-scheduling.json"), "utf8"));
    doc.content.push({ type: "Embed", props: { id: "embed-1", aspect: 16 / 9, ...props } });
    try {
      parseCaseStudy(doc, { mode, source: "t" });
      return "";
    } catch (error) {
      return (error as Error).message;
    }
  };

  it("saves empty as a draft, and publishes only with a Figma link", () => {
    expect(study({ url: "" }, "draft")).toBe("");
    expect(study({ url: "" }, "publish")).toMatch(/Embed embed-1: url must be a figma\.com link/);
    expect(study({ url: "https://www.figma.com/proto/AbC123/Flow", title: "Checkout", caption: "Tap through", placement: { start: 2, span: 10 } }, "publish")).toBe("");
  });

  it("refuses http, a Figma file Figma won't frame, pasted HTML, and a shape out of range, in a draft too", () => {
    // Another site's https page is framed as it is since Dec 24, 2026 (pages.ts).
    expect(study({ url: "https://codepen.io/pen/1" }, "draft")).toBe("");
    expect(study({ url: "http://codepen.io/pen/1" }, "draft")).toMatch(/url must be a figma\.com link/);
    expect(study({ url: "https://www.figma.com/site/AbC123/Home" }, "draft")).toMatch(/url must be a figma\.com link/);
    expect(study({ url: '<iframe src="https://www.figma.com/proto/AbC123/x">' }, "draft")).toMatch(/url must be a figma\.com link/);
    expect(study({ url: "", html: "<script>1</script>" }, "draft")).toMatch(/Unrecognized key.*html/);
    expect(study({ url: "", aspect: 11 }, "draft")).toMatch(/aspect/);
  });
});

describe("links Figma won't let another site frame", () => {
  it("names the product, so the editor can say why the link didn't take", () => {
    expect(unframedFigmaProduct("https://www.figma.com/site/AbC123/Home")).toBe("Sites");
    expect(unframedFigmaProduct("https://www.figma.com/buzz/AbC123/Post")).toBe("Buzz");
    expect(isFigmaLink("https://www.figma.com/site/AbC123/Home")).toBe(false);
    expect(figmaCard("https://www.figma.com/site/AbC123/Home")).toBeUndefined();
  });

  it("says nothing for a link that frames, another host, or plain text", () => {
    expect(unframedFigmaProduct("https://www.figma.com/design/AbC123/File")).toBeUndefined();
    expect(unframedFigmaProduct("https://example.com/make/AbC123")).toBeUndefined();
    expect(unframedFigmaProduct("https://www.figma.com/make/AbC123/Demo")).toBeUndefined();
    expect(unframedFigmaProduct("make")).toBeUndefined();
  });
});

describe("embed code pasted from Figma's Share", () => {
  it("gives up its frame's address and nothing else", () => {
    const code = '<iframe style="border: 1px solid rgba(0, 0, 0, 0.1);" width="800" height="450" src="https://embed.figma.com/design/AbC123/File?node-id=0-1&amp;embed-host=share" allowfullscreen></iframe><script>alert(1)</script>';
    const link = figmaLinkFrom(code);
    expect(link).toBe("https://embed.figma.com/design/AbC123/File?node-id=0-1&embed-host=share");
    expect(isFigmaLink(link)).toBe(true);
    // The frame the page builds is its own: Figma's embed of that file, with the page's own settings.
    expect(figmaEmbedSrc(link)).toMatch(/^https:\/\/embed\.figma\.com\/design\/AbC123\/File\?node-id=0-1&embed-host=portfolio/);
  });

  it("reads single quotes and no quotes, and leaves a plain link as typed", () => {
    expect(figmaLinkFrom("<iframe src='https://embed.figma.com/proto/AbC123/x'></iframe>")).toBe("https://embed.figma.com/proto/AbC123/x");
    expect(figmaLinkFrom("<IFRAME width=1 src=https://embed.figma.com/board/AbC123/x>")).toBe("https://embed.figma.com/board/AbC123/x");
    expect(figmaLinkFrom("  https://www.figma.com/proto/AbC123/Flow  ")).toBe("https://www.figma.com/proto/AbC123/Flow");
  });

  it("a frame from any other host is still refused as a link", () => {
    expect(isFigmaLink(figmaLinkFrom('<iframe src="https://evil.example/x"></iframe>'))).toBe(false);
    expect(isFigmaLink(figmaLinkFrom('<iframe src="javascript:alert(1)"></iframe>'))).toBe(false);
  });
});

describe("a page published from Figma (figma.site)", () => {
  it("is a Figma link shown as a card that runs it: its own address, without query or fragment, and no frame at rest", () => {
    expect(isFigmaLink("https://quiet-river-1234.figma.site")).toBe(true);
    expect(figmaCard("https://quiet-river-1234.figma.site")).toEqual({ card: "run", src: "https://quiet-river-1234.figma.site/" });
    expect(figmaCard("https://quiet-river-1234.figma.site/pricing?ref=x#top")).toEqual({ card: "run", src: "https://quiet-river-1234.figma.site/pricing" });
    expect(figmaEmbedSrc("https://quiet-river-1234.figma.site")).toBeUndefined();
  });

  it.each([
    "http://quiet-river-1234.figma.site/",
    "https://figma.site/",
    "https://a.b.figma.site/",
    "https://quiet-river.figma.site.example.com/",
    "https://examplefigma.site/",
    "https://user@quiet-river.figma.site/",
    "https://quiet-river.figma.site:8443/",
    "https://-river.figma.site/",
    "https://my-own-domain.com/",
  ])("%s is not one", (link) => {
    expect(isFigmaLink(link)).toBe(false);
    expect(figmaCard(link)).toBeUndefined();
  });
});

describe("a Make file's own link", () => {
  it("is a Figma link shown as a card that opens it: never framed, its query dropped", () => {
    expect(isFigmaLink("https://www.figma.com/make/AbC123/Demo?t=x&fullscreen=1")).toBe(true);
    expect(figmaCard("https://figma.com/make/AbC123/Demo?t=x&fullscreen=1")).toEqual({ card: "open", src: "https://www.figma.com/make/AbC123/Demo" });
    expect(figmaCard("https://www.figma.com/make/AbC123")).toEqual({ card: "open", src: "https://www.figma.com/make/AbC123" });
    expect(figmaEmbedSrc("https://www.figma.com/make/AbC123/Demo")).toBeUndefined();
  });

  it.each(["http://www.figma.com/make/AbC123/Demo", "https://example.com/make/AbC123/Demo", "https://www.figma.com/make/", "https://www.figma.com/make/a%2Fb/x"])(
    "%s is not one",
    (link) => expect(figmaCard(link)).toBeUndefined(),
  );

  it("a prototype or file link is no card", () => {
    expect(figmaCard("https://www.figma.com/proto/AbC123/Flow")).toBeUndefined();
  });
});
