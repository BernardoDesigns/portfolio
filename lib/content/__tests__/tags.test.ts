import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCaseStudy } from "../schema";
import { MAX_TAGS, MAX_TAG_LENGTH } from "../tags";

// The tests' own study: a sample, with the tags each case sets. No real study's tags are read here.
const SAMPLE = path.resolve(__dirname, "../../../content/case-studies/sample-clinic-scheduling.json");
function study(tags: unknown, mode: "draft" | "publish" = "publish") {
  const raw = JSON.parse(fs.readFileSync(SAMPLE, "utf8"));
  if (tags === undefined) delete raw.root.props.tags;
  else raw.root.props.tags = tags;
  try {
    return { tags: parseCaseStudy(raw, { mode, source: "test.json" }).root.props.tags, problem: "" };
  } catch (error) {
    return { tags: undefined, problem: (error as Error).message };
  }
}

describe("a study's tags in the schema", () => {
  it("are optional: a study with none, or with an empty list, publishes", () => {
    expect(study(undefined)).toEqual({ tags: undefined, problem: "" });
    expect(study([])).toEqual({ tags: [], problem: "" });
  });

  it("keeps a full list as written", () => {
    const full = Array.from({ length: MAX_TAGS }, (_, i) => `Tag ${i + 1}`);
    expect(study(full).tags).toEqual(full);
    expect(study(["x".repeat(MAX_TAG_LENGTH)]).problem).toBe("");
  });

  it.each(["draft", "publish"] as const)("refuses a bad list in a %s, naming the field", (mode) => {
    const tooMany = Array.from({ length: MAX_TAGS + 1 }, (_, i) => `Tag ${i + 1}`);
    expect(study(tooMany, mode).problem).toBe(`test.json root.props.tags must be ${MAX_TAGS} tags or fewer`);
    expect(study(["x".repeat(MAX_TAG_LENGTH + 1)], mode).problem).toBe(`test.json root.props.tags[0] must be ${MAX_TAG_LENGTH} characters or fewer`);
    expect(study(["One", ""], mode).problem).toBe("test.json root.props.tags[1] is an empty tag");
    expect(study([" padded "], mode).problem).toBe("test.json root.props.tags[0] must not start or end with a space");
    expect(study(["Two\nlines"], mode).problem).toBe("test.json root.props.tags[0] must be one line");
    expect(study(["Systems", "systems"], mode).problem).toBe("test.json root.props.tags must not repeat a tag");
    expect(study("Systems", mode).problem).toContain("root.props.tags");
    expect(study([7], mode).problem).toContain("root.props.tags[0]");
  });
});
