import { describe, expect, it } from "vitest";
import { dropIndex } from "../reorder";

// Four blocks, 100px tall, stacked with no gap: middles at 50, 150, 250, 350.
const middles = [50, 150, 250, 350];

describe("dropIndex: where a block carried by its handle lands", () => {
  it("stays put when it isn't carried past a neighbour's middle", () => {
    expect(dropIndex(middles, 1, 0)).toBe(1);
    expect(dropIndex(middles, 1, 99)).toBe(1);
    expect(dropIndex(middles, 1, -99)).toBe(1);
  });

  it("moves down one place past the next middle, and more past more", () => {
    expect(dropIndex(middles, 1, 101)).toBe(2);
    expect(dropIndex(middles, 1, 201)).toBe(3);
  });

  it("moves up the same way", () => {
    expect(dropIndex(middles, 2, -101)).toBe(1);
    expect(dropIndex(middles, 2, -201)).toBe(0);
  });

  it("never goes past either end", () => {
    expect(dropIndex(middles, 0, -1000)).toBe(0);
    expect(dropIndex(middles, 0, 1000)).toBe(3);
    expect(dropIndex(middles, 3, 1000)).toBe(3);
  });

  it("counts blocks of any height by their middles", () => {
    // 40, 400 and 60px tall: middles at 20, 240, 470.
    expect(dropIndex([20, 240, 470], 0, 230)).toBe(1);
    expect(dropIndex([20, 240, 470], 0, 219)).toBe(0);
  });
});
