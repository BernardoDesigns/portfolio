import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCaseStudy } from "../schema";

const clinic = () => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../../../content/case-studies/sample-clinic-scheduling.json"), "utf8"));

function problems(raw: unknown, mode: "draft" | "publish"): string {
  try {
    parseCaseStudy(raw, { mode, source: "test.json" });
    return "";
  } catch (error) {
    return (error as Error).message;
  }
}

/** The clinic sample with this link on its first Image. */
function linked(link: unknown) {
  const doc = clinic();
  doc.content.find((b: { type: string }) => b.type === "Image").props.link = link;
  return doc;
}

describe("Image link", () => {
  it("is optional: a study without one parses as it did", () => {
    expect(problems(clinic(), "publish")).toBe("");
  });

  it.each(["https://example.com/case", "http://example.com", "mailto:hello@example.com", "/work/other-study", "/work/other-study#results", ""])(
    "takes %j, in both modes",
    (link) => {
      expect(problems(linked(link), "publish")).toBe("");
      expect(problems(linked(link), "draft")).toBe("");
    },
  );

  it.each(["javascript:alert(1)", "JavaScript:alert(1)", "java\tscript:alert(1)", "data:text/html,hi", "//other.site/x", "/\\other.site", "example.com", "ftp://example.com"])(
    "refuses %j, in both modes, naming the field",
    (link) => {
      for (const mode of ["publish", "draft"] as const) {
        expect(problems(linked(link), mode)).toMatch(/Image .*: link must be an http, https or mailto URL, or a path on this site/);
      }
    },
  );

  it("is the Image's own: a Divider can't take one", () => {
    const doc = clinic();
    doc.content.find((b: { type: string }) => b.type === "Divider").props.link = "https://example.com";
    expect(problems(doc, "draft")).toMatch(/Divider .*Unrecognized key.*link/);
  });
});
