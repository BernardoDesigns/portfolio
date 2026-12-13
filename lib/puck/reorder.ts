import type { Placement } from "../content/layout";

/**
 * Where a block dragged by its handle lands: the place among the others that its middle was let go at.
 * `middles` holds every block's vertical middle at rest, in page order; `from` is the dragged block's index and
 * `distance` how far down (negative: up) it was carried, in px. The answer is its index once moved.
 */
export function dropIndex(middles: number[], from: number, distance: number): number {
  const at = middles[from] + distance;
  return middles.filter((middle, index) => index !== from && middle < at).length;
}

/** A block at rest on the canvas: its box, the columns it keeps (none stored: the whole row) and whether its type can keep any. */
export type Resting = { top: number; bottom: number; placement?: Placement; pairs: boolean };
/** Where a carried block would land: its place in page order, its columns, and the strip that marks both. */
export type Drop = { index: number; placement?: Placement; strip: { start: number; span: number; top: number; height: number } };

/** The fewest columns a block is cut to so it fits beside another (docs/specs/drag-beside.md). */
export const MIN_SPAN = 2;
const COLUMNS = 12;
const end = (placement: Placement) => placement.start + placement.span - 1;

/**
 * The page's row rule (docs/specs/resize.md), as the grid lays it out: a block sits beside the one before it when both
 * keep columns and it starts to the right of everything in that row. The answer is the rows, each a list of indexes.
 */
export function rowsOf(blocks: { placement?: Placement }[]): number[][] {
  const rows: number[][] = [];
  let reach = COLUMNS;
  blocks.forEach(({ placement }, index) => {
    if (placement && rows.length && placement.start > reach) rows.at(-1)!.push(index);
    else rows.push([index]);
    reach = placement ? end(placement) : COLUMNS;
  });
  return rows;
}

/**
 * Where a block carried by its handle lands (docs/specs/drag-beside.md). `blocks` are all the blocks at rest in page
 * order, `from` the carried one, `at.y` its carried middle and `at.start` the seam nearest its carried left edge (left
 * out for a drag that stayed in its column: the block keeps its columns and only changes rows). `span` is the columns it
 * covers now. The strip is read off the page as it would stand after the drop, so it never shows another place.
 */
export function dropPlace(blocks: Resting[], from: number, at: { y: number; start?: number }, span: number): Drop {
  const carried = blocks[from];
  const others = blocks.filter((_, index) => index !== from);
  const rows = rowsOf(others).map((members) => {
    const [top, bottom] = [Math.min(...members.map((i) => others[i].top)), Math.max(...members.map((i) => others[i].bottom))];
    const placed = members.every((i) => others[i].placement);
    return { members, top, bottom, first: placed ? others[members[0]].placement!.start : 1, last: placed ? end(others[members.at(-1)!].placement!) : COLUMNS };
  });
  const sideways = carried.pairs && at.start !== undefined;
  const width = Math.min(COLUMNS, Math.max(sideways ? MIN_SPAN : 1, Math.round(span)));
  const over = sideways ? Math.min(COLUMNS + 1 - width, Math.max(1, Math.round(at.start!))) : 0;
  // On its own: the columns it is over, or the ones it had.
  const alone = sideways ? { start: over, span: width } : carried.placement;
  const before = (row: (typeof rows)[number]) => row.members[0];
  const after = (row: (typeof rows)[number]) => row.members.at(-1)! + 1;

  let index = others.length;
  let placement = alone;
  const held = rows.find((row) => at.y >= row.top && at.y <= row.bottom);
  if (!held) {
    // Between rows: before the first row whose middle is under the pointer.
    const next = rows.find((row) => (row.top + row.bottom) / 2 > at.y);
    if (next) index = before(next);
  } else if (!sideways) {
    index = at.y < (held.top + held.bottom) / 2 ? before(held) : after(held);
  } else {
    // Over a row: the side the block's middle is on, and the free columns there.
    const right = over + (width - 1) / 2 >= (held.first + held.last) / 2;
    const free = right ? COLUMNS - held.last : held.first - 1;
    index = right ? after(held) : before(held);
    if (free >= MIN_SPAN) {
      const cut = Math.min(width, free);
      placement = right ? { start: Math.min(Math.max(over, held.last + 1), COLUMNS + 1 - cut), span: cut } : { start: Math.min(over, held.first - cut), span: cut };
    } else {
      // No fit: a row of its own under that one.
      index = after(held);
    }
  }

  // The strip: the page as it would stand, by the same rule the grid uses.
  const landed = [...others.slice(0, index), { ...carried, placement }, ...others.slice(index)];
  const rowsAfter = rowsOf(landed);
  const own = rowsAfter.findIndex((members) => members.includes(index));
  const beside = rowsAfter[own].filter((i) => i !== index);
  const edge = (row: number[] | undefined, side: "top" | "bottom") => (row ? Math[side === "top" ? "min" : "max"](...row.filter((i) => i !== index).map((i) => landed[i][side])) : undefined);
  const top = beside.length ? edge(rowsAfter[own], "top")! : edge(rowsAfter[own - 1], "bottom") ?? edge(rowsAfter[own + 1], "top") ?? carried.top;
  const height = beside.length ? edge(rowsAfter[own], "bottom")! - top : carried.bottom - carried.top;
  return { index, placement, strip: { start: placement?.start ?? 1, span: placement?.span ?? COLUMNS, top, height } };
}
