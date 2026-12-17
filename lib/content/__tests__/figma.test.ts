import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { parseCaseStudy } from "../schema";
import { figmaEmbedSrc, isFigmaLink } from "../figma";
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
      { type: "Divider", props: { space: 24, id: "d1" } },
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

  it("refuses any other host, pasted HTML, and a shape out of range, in a draft too", () => {
    expect(study({ url: "https://codepen.io/pen/1" }, "draft")).toMatch(/url must be a figma\.com link/);
    expect(study({ url: '<iframe src="https://www.figma.com/proto/AbC123/x">' }, "draft")).toMatch(/url must be a figma\.com link/);
    expect(study({ url: "", html: "<script>1</script>" }, "draft")).toMatch(/Unrecognized key.*html/);
    expect(study({ url: "", aspect: 10 }, "draft")).toMatch(/aspect/);
  });
});
