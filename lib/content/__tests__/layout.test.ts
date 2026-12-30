import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { EDGE_TO_EDGE, isEdge, PRESETS, RESIZABLE } from "../layout";
import { parseCaseStudy } from "../schema";

const clinic = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../content/case-studies/sample-clinic-scheduling.json"), "utf8"));

function problems(raw: unknown, mode: "draft" | "publish" = "publish"): string {
  try {
    parseCaseStudy(raw, { mode, source: "test.json" });
    return "";
  } catch (error) {
    return (error as Error).message;
  }
}

/** The clinic sample with this layout on its first block of each resizable type. */
function withLayout(layout: unknown) {
  const doc = clinic();
  for (const type of RESIZABLE) {
    const block = doc.content.find((b: { type: string }) => b.type === type);
    if (block) block.props.placement = layout;
  }
  return doc;
}

describe("placement (start and span on the 12 columns)", () => {
  it("is optional: a study without one parses, in both modes, as it did", () => {
    expect(problems(clinic())).toBe("");
    expect(problems(clinic(), "draft")).toBe("");
  });

  it("is kept on every content block, in both modes", () => {
    const doc = withLayout({ start: 7, span: 6 });
    expect(problems(doc)).toBe("");
    const parsed = parseCaseStudy(doc, { mode: "draft", source: "test.json" });
    const kept = parsed.content.filter((b) => "placement" in b.props).map((b) => b.type);
    expect(kept).toEqual(expect.arrayContaining(["SectionHeading", "RichText", "Image"]));
    for (const type of kept) expect((RESIZABLE as readonly string[]).includes(type)).toBe(true);
  });

  it.each([
    [{ start: 0, span: 4 }, "too small"],
    [{ start: 1, span: 13 }, "too big"],
    [{ start: 7, span: 7 }, "must end by column 12"],
    [{ start: 1.5, span: 4 }, "expected int"],
    [{ start: 1, span: 4, row: 2 }, "Unrecognized key"],
  ])("refuses %o", (layout, message) => {
    expect(problems(withLayout(layout))).toMatch(new RegExp(`placement.*${message}`, "i"));
  });

  it("is taken by a Divider and a Spacer too, with their room in steps of 8 up to 240", () => {
    const doc = clinic();
    const divider = doc.content.find((b: { type: string }) => b.type === "Divider").props;
    divider.placement = { start: 3, span: 6 };
    expect(problems(doc)).toBe("");
    for (const space of [0, 24, 44, 248, 40.5]) {
      divider.space = space;
      expect(problems(doc), String(space)).toMatch(/Divider .*space/);
    }
  });
});

/** The clinic sample with this layout on its first block of one type. */
function withLayoutOn(type: string, layout: unknown) {
  const doc = clinic();
  doc.content.find((b: { type: string }) => b.type === type).props.placement = layout;
  return doc;
}

describe("edge to edge (a block as wide as the window, docs/specs/edge-to-edge-blocks.md)", () => {
  it("is kept on a block that carries pictures, on all 12 columns, in both modes", () => {
    const doc = withLayoutOn("Image", { start: 1, span: 12, edge: true });
    expect(problems(doc)).toBe("");
    const parsed = parseCaseStudy(doc, { mode: "draft", source: "test.json" });
    expect(parsed.content.find((b) => b.type === "Image")!.props).toMatchObject({ placement: { start: 1, span: 12, edge: true } });
  });

  it.each([
    [{ start: 2, span: 11, edge: true }, "is edge to edge only on all 12 columns"],
    [{ start: 1, span: 11, edge: true }, "is edge to edge only on all 12 columns"],
    [{ start: 1, span: 12, edge: false }, "expected true"],
  ])("refuses %o on an image", (layout, message) => {
    expect(problems(withLayoutOn("Image", layout))).toMatch(new RegExp(`placement.*${message}`, "i"));
  });

  it.each(["RichText", "SectionHeading", "Divider"])("refuses it on a %s, which stays inside the columns", (type) => {
    expect(problems(withLayoutOn(type, { start: 1, span: 12, edge: true }))).toMatch(/placement.*Unrecognized key/i);
  });

  it("names the blocks that take it, all of them resizable, and reads a placement", () => {
    expect([...EDGE_TO_EDGE]).toEqual(["Image", "SlideShow", "Video", "BeforeAfter", "Embed"]);
    for (const type of EDGE_TO_EDGE) expect((RESIZABLE as readonly string[]).includes(type)).toBe(true);
    expect(isEdge({ start: 1, span: 12, edge: true })).toBe(true);
    expect(isEdge({ start: 1, span: 12 })).toBe(false);
    expect(isEdge({ start: 2, span: 11, edge: true })).toBe(false);
    expect(isEdge(undefined)).toBe(false);
  });
});
