import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PRESETS, RESIZABLE } from "../layout";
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
    expect(kept).toEqual(expect.arrayContaining(["SectionHeading", "RichText", "Image", "Gallery", "Quote"]));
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

  it("isn't taken by a Divider or a Spacer: rules and air keep their own size", () => {
    const doc = clinic();
    doc.content.find((b: { type: string }) => b.type === "Divider").props.placement = { start: 1, span: 6 };
    expect(problems(doc)).toMatch(/Divider .*Unrecognized key.*placement/);
  });
});

describe("Image sizes", () => {
  it("name the columns each stored size gives an image that has no placement", () => {
    expect(PRESETS).toEqual({ inline: { start: 2, span: 8 }, wide: { start: 1, span: 10 }, full: { start: 1, span: 12 } });
  });
});
