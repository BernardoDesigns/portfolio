import { describe, expect, it } from "vitest";
import { sameProportions } from "../proportions";

describe("sameProportions: whether a block's box shape still fits its picture", () => {
  it("holds for the same picture at another size, to a pixel of rounding", () => {
    expect(sameProportions({ width: 1200, height: 800 }, { width: 2400, height: 1600 })).toBe(true);
    expect(sameProportions({ width: 1200, height: 800 }, { width: 1599, height: 1067 })).toBe(true);
  });

  it("fails for a new crop, and for a block with no picture yet", () => {
    expect(sameProportions({ width: 1200, height: 800 }, { width: 800, height: 800 })).toBe(false);
    expect(sameProportions(undefined, { width: 800, height: 800 })).toBe(false);
    expect(sameProportions({ width: 0, height: 0 }, { width: 800, height: 800 })).toBe(false);
  });
});
