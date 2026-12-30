import { describe, expect, it } from "vitest";
import { dropIndex, dropPlace, rowsOf, type Resting } from "../reorder";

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

describe("rowsOf: the page's row rule", () => {
  const at = (start: number, span: number) => ({ placement: { start, span } });
  it("puts a block beside the one before it when it starts to its right", () => {
    expect(rowsOf([at(1, 6), at(7, 6), at(1, 12)])).toEqual([[0, 1], [2]]);
  });
  it("drops a block that would overlap, or that starts to the left, to a row of its own", () => {
    expect(rowsOf([at(1, 6), at(6, 7)])).toEqual([[0], [1]]);
    expect(rowsOf([at(7, 6), at(1, 6)])).toEqual([[0], [1]]);
  });
  it("keeps a block with no columns alone, and nothing beside it", () => {
    expect(rowsOf([at(1, 4), {}, at(7, 6)])).toEqual([[0], [1], [2]]);
  });
});

describe("dropPlace: where a block carried anywhere on the grid lands (docs/specs/drag-beside.md)", () => {
  // Rows 100px tall, no gap. A picture on columns 2 to 6, a full-width divider, a text on 2 to 9 last.
  const box = (row: number, start?: number, span?: number, pairs = true): Resting => ({ top: row * 100, bottom: row * 100 + 100, pairs, placement: start ? { start, span: span! } : undefined });
  const page = [box(0, 2, 5), box(1, undefined, undefined, false), box(2, 2, 8)];
  // The columns the carried block is seen on at the press (the start only matters when nothing is stored).
  const on = (span: number, start = 1) => ({ start, span });

  it("an edge to edge block carried with the pointer anywhere sideways changes rows and stays edge to edge", () => {
    const wide: Resting = { top: 100, bottom: 200, pairs: true, placement: { start: 1, span: 12, edge: true } };
    for (const start of [undefined, 1, 3, 9]) {
      expect(dropPlace([box(0, 2, 5), wide, box(2, 2, 8)], 1, { y: 20, start }, on(12)).placement).toEqual({ start: 1, span: 12, edge: true });
      expect(dropPlace([box(0, 2, 5), wide, box(2, 2, 8)], 1, { y: 290, start }, on(12)).placement).toEqual({ start: 1, span: 12, edge: true });
    }
  });

  it("beside, on the right: the free columns on that side, after the row's last block, span kept when it fits", () => {
    const drop = dropPlace([box(0, 2, 5), box(1, 2, 4)], 1, { y: 50, start: 8 }, on(4));
    expect(drop).toEqual({ index: 1, placement: { start: 8, span: 4 }, strip: { start: 8, span: 4, top: 0, height: 100 } });
  });

  it("beside, on the right: pushed past the neighbour's edge when all of it still fits", () => {
    expect(dropPlace([box(0, 2, 5), box(1, 2, 6)], 1, { y: 50, start: 5 }, on(6))).toMatchObject({ index: 1, placement: { start: 7, span: 6 } });
  });

  it("a carry never cuts the block: beside a row with less room than its width, a row of its own under it, width kept", () => {
    expect(dropPlace(page, 2, { y: 50, start: 6 }, on(8))).toMatchObject({ index: 1, placement: { start: 5, span: 8 }, strip: { start: 5, span: 8, top: 100 } });
    expect(dropPlace([box(0, 1, 10), box(1, 2, 8)], 1, { y: 50, start: 9 }, on(8))).toMatchObject({ index: 1, placement: { start: 5, span: 8 } });
    expect(dropPlace([box(0, 7, 6), box(1, 2, 8)], 1, { y: 50, start: 1 }, on(8))).toMatchObject({ index: 1, placement: { start: 1, span: 8 } });
  });

  it("beside, on the left: before the row's first block, which keeps its place beside it", () => {
    const drop = dropPlace([box(0, 7, 6), box(1, 2, 6)], 1, { y: 50, start: 1 }, on(6));
    expect(drop).toMatchObject({ index: 0, placement: { start: 1, span: 6 }, strip: { start: 1, span: 6, top: 0, height: 100 } });
    expect(rowsOf([{ placement: drop.placement }, { placement: { start: 7, span: 6 } }])).toEqual([[0, 1]]);
  });

  it("a text with no columns stored is carried at the width it is seen (the reading columns), never the whole row", () => {
    const loose = [box(0, 2, 5), { ...box(1), pairs: true }];
    // Straight up: nothing written, and the strip is the reading columns, not 1 to 12.
    expect(dropPlace(loose, 1, { y: 20 }, on(8, 2))).toEqual({ index: 0, placement: undefined, strip: { start: 2, span: 8, top: 0, height: 100 } });
    // Sideways: the columns it is over, eight wide as seen.
    expect(dropPlace(loose, 1, { y: 250, start: 4 }, on(8, 2))).toMatchObject({ index: 1, placement: { start: 4, span: 8 }, strip: { start: 4, span: 8 } });
  });

  it("no fit: too few free columns on that side, a row of its own under that one at the columns it is over", () => {
    const drop = dropPlace([box(0, 1, 11), box(1, 2, 8)], 1, { y: 50, start: 5 }, on(8));
    expect(drop).toEqual({ index: 1, placement: { start: 5, span: 8 }, strip: { start: 5, span: 8, top: 100, height: 100 } });
  });

  it("nothing lands beside a block that keeps no columns", () => {
    const drop = dropPlace(page, 0, { y: 150, start: 8 }, on(5));
    expect(drop).toMatchObject({ index: 1, placement: { start: 8, span: 5 }, strip: { top: 200 } });
    expect(rowsOf([{}, { placement: drop.placement }, { placement: { start: 2, span: 8 } }])).toEqual([[0], [1], [2]]);
  });

  it("a block that keeps no columns only changes rows, whole rows at a time", () => {
    const pair = [box(0, 1, 6), { ...box(0, 7, 6) }, box(1, undefined, undefined, false)];
    expect(dropPlace(pair, 2, { y: 20, start: 7 }, on(12))).toEqual({ index: 0, placement: undefined, strip: { start: 1, span: 12, top: 0, height: 100 } });
    expect(dropPlace(pair, 2, { y: 80, start: 7 }, on(12))).toMatchObject({ index: 2, placement: undefined });
  });

  it("a drag that stayed in its column keeps the block's columns and only reorders", () => {
    expect(dropPlace(page, 2, { y: 20 }, on(8))).toMatchObject({ index: 0, placement: { start: 2, span: 8 } });
    expect(dropPlace(page, 0, { y: 400 }, on(5))).toMatchObject({ index: 2, placement: { start: 2, span: 5 } });
    // Not carried past anything: where it was.
    expect(dropPlace(page, 1, { y: 150 }, on(12))).toMatchObject({ index: 1, placement: undefined });
  });

  it("between rows: a row of its own there, at the columns it is over, kept inside 1 to 12", () => {
    const gapped = [box(0, 1, 6), { ...box(2, 1, 6) }];
    expect(dropPlace([...gapped, box(3, 2, 8)], 2, { y: 150, start: 9 }, on(8))).toMatchObject({ index: 1, placement: { start: 5, span: 8 } });
  });

  it("the strip is the page after the drop: let go under a row it fits beside, the grid pairs it there and the strip says so", () => {
    // Text on 1 to 4, a gap, a full-width block. Let go in the gap at 6 to 9, the row rule puts it beside the text.
    const drop = dropPlace([box(0, 1, 4), box(2, undefined, undefined, false), box(3, 2, 4)], 2, { y: 150, start: 6 }, on(4));
    expect(drop).toEqual({ index: 1, placement: { start: 6, span: 4 }, strip: { start: 6, span: 4, top: 0, height: 100 } });
  });
});
