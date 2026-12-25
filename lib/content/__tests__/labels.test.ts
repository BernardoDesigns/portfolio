import { describe, expect, it } from "vitest";
import { MAX_LABELS, MAX_LABEL_LENGTH, cleanLabel, hasLabel, labelLine, labelsInUse, labelsProblem, toggleLabel } from "../labels";
import { getCaseStudy } from "../repo";
import { parseCaseStudy } from "../schema";

const OPTS = { mode: "publish", source: "test" } as const;

describe("a case study's labels", () => {
  it("cleans a typed label and finds one whatever its letter case", () => {
    expect(cleanLabel("  Built   with AI ")).toBe("Built with AI");
    expect(hasLabel(["Built with AI"], "built with ai")).toBe(true);
    expect(hasLabel(["Built with AI"], "Designed for AI")).toBe(false);
  });

  it("ticks a label onto the end and unticks it by any spelling", () => {
    expect(toggleLabel(["A"], "B")).toEqual(["A", "B"]);
    expect(toggleLabel(["A", "B"], "a")).toEqual(["B"]);
  });

  it("says why a list can't be kept", () => {
    expect(labelsProblem(["A", "B", "C"])).toBeUndefined();
    expect(labelsProblem(["A", "B", "C", "D"])).toBe(`Keep it to ${MAX_LABELS} labels.`);
    expect(labelsProblem(["x".repeat(MAX_LABEL_LENGTH + 1)])).toMatch(/is too long/);
    expect(labelsProblem(["A", "a"])).toBe('"a" is there twice.');
  });

  it("lists the labels in use once each, by the alphabet", () => {
    expect(labelsInUse([["Designed for AI", "Built with AI"], undefined, ["built with ai", "Design leadership"]])).toEqual(["Built with AI", "Design leadership", "Designed for AI"]);
    expect(labelLine(["A", "B"])).toBe("A · B");
    expect(labelLine(undefined)).toBe("");
  });

  it("are kept by the schema as a short list of one-line words, and may be left out", () => {
    const doc = structuredClone(getCaseStudy("sample-field-notes")!);
    const withLabels = (labels: unknown) => ({ ...doc, root: { props: { ...doc.root.props, labels } } });
    expect(parseCaseStudy(doc, OPTS).root.props.labels).toBeUndefined();
    expect(parseCaseStudy(withLabels(["Built with AI", "Designed for AI"]), OPTS).root.props.labels).toEqual(["Built with AI", "Designed for AI"]);
    for (const bad of [[""], [" padded "], ["A", "a"], ["1", "2", "3", "4"], ["x".repeat(MAX_LABEL_LENGTH + 1)], ["two\nlines"], "one"]) {
      expect(() => parseCaseStudy(withLabels(bad), OPTS)).toThrow();
    }
  });
});
