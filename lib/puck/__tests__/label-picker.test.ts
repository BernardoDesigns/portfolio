import { describe, expect, it } from "vitest";
import { withoutLabel } from "../../content/labels";
import { deleteQuestion } from "../label-picker";

describe("deleting a label", () => {
  it("asks first, naming what changes on the live site and what waits for this study's Publish", () => {
    expect(deleteQuestion("Pre LLM", [], true)).toBe(`Delete the label "Pre LLM"? No other study carries it. On this study it goes with your next Publish. This can't be undone.`);
    expect(deleteQuestion("Pre LLM", ["Casetext"], false)).toBe(`Delete the label "Pre LLM"? It comes off 1 other study on the live site right away: Casetext. This can't be undone.`);
    expect(deleteQuestion("Pre LLM", ["A", "B", "C", "D", "E"], true)).toBe(
      `Delete the label "Pre LLM"? It comes off 5 other studies on the live site right away: A, B, C and 2 more. On this study it goes with your next Publish. This can't be undone.`,
    );
  });

  it("takes a label out of a list whatever its letter case", () => {
    expect(withoutLabel(["Pre LLM", "Leadership"], "pre llm")).toEqual(["Leadership"]);
    expect(withoutLabel(["Leadership"], "Pre LLM")).toEqual(["Leadership"]);
  });
});
