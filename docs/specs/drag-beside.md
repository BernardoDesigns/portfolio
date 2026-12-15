# Drag beside: the handle carries a block anywhere on the grid

Two lanes. cms half is light ceremony: unit tests and one e2e as proof, a code-only Critic. The kit half is the site lane's, see "For the site window". Builds after `editor-canvas-grid` (the canvas must show pairs before a drag can make one).

Bernardo's call (Dec 12, sketch 16 approved): "when an image is set to inline I expect to be able to drag a text field next to it so that they are side by side... like a normal layout program would". Today the handle only moves a block up and down.

It stays a grid. A block lands on the 12 column seams and in a row, never at a free x and y, so the page always stacks on a phone.

## Promises

1. **A drag can end beside a block, and the pair is one undo step.** Letting go writes the block's new place in page order and its columns together, as one history step that autosaves like any edit.
2. **What the strip shows is what the drop does.** While a block is carried, a dashed strip marks the columns and row it will take. Letting go puts it exactly there.
3. **Nothing ever overlaps.** Where the block can't fit beside its neighbour, it lands in its own row at the columns it is over.

## Rules

The page pairs blocks by page order and columns (docs/specs/resize.md, row rule): a block sits beside the previous one when it starts to the right of it and overlaps nothing in that row. So a drop is always an index and a `placement`.

- **Which row.** The row whose vertical span holds the pointer, else the gap between rows the pointer is nearest (today's reorder).
- **Which columns.** The block keeps its span. Its start is the seam nearest the block's carried left edge, kept inside 1 to 12.
- **Beside.** Over a row with free columns at least as wide as the block on the pointer's side (Bernardo, Dec 15: "true drag and drop means the block's size doesn't change"; a carry used to cut the span to fit, down to 2):
  - the block takes its own span of the free columns on that side, never cut;
  - dropped to the right of the row's last block, it goes after it in page order;
  - dropped to the left of the row's first block, it goes before it, and that block keeps its place beside it.
- **No fit.** Fewer free columns on that side than the block is wide: the strip moves to a new row under that one, at the columns the block is over.
- **Seen width.** A block with no columns stored (a text on the reading columns 2 to 9) is carried at the width it is seen, not the whole row it fills in the grid: the strip shows those columns, a straight drag stores nothing, a sideways one stores the seen span at the new start.
- **Vertical only.** A drag that stays within one column of where it started keeps the block's columns and only reorders, as today.
- **Blocks without a placement** (everything but RichText, Image and Video) reorder only. They are full width, so nothing lands beside them either.
- **Under 768px** the canvas is stacked and the frame draws no handle, so there is nothing to drag.
- **Cancel.** Esc, pointercancel or lost capture puts the block back: no write, no history step.
- **Keys.** On the handle, Left and Right move the block's start one column (one step each, span kept, nothing at the grid's edge), beside Up and Down.
- **Scroll.** While a block is carried near the window's top or bottom edge the page scrolls, so a long study can be laid out by drag. cms work, in `frames.tsx`.

## cms: what gets built

- `lib/puck/reorder.ts` gains `dropPlace(blocks, from, at, shown)`: pure, returns `{ index, placement, strip }`. `blocks` are the blocks' boxes and columns at rest. The strip is read off the page as it would stand after the drop (`rowsOf`, the row rule), so it can't show another place. Unit tests for every rule above.
- `lib/puck/frames.tsx`: the drag carries x as well as y (`translate`), asks `dropPlace` on each move for the strip, and on drop dispatches the move and the placement with one recorded step. Left and Right on the handle write `placement.start`.
- Gate e2e: drag a text block beside an inline image, expect both in one row and one undo to put it back; drag where it can't fit, expect its own row; Esc mid-drag changes nothing. One least-room case: the pair at the page floor.

## For the site window

The contract. Nothing here is built in the site lane by the cms PR. The kit's own spec is `docs/specs/drag-beside-kit.md`, which wins where the two differ.

- **BlockFrame reports both axes.** `onDrag(y, x)`: x is a second argument, so today's call keeps working. A cancel is `onDrag(0, 0)` then `onDragEnd()`.
- **Handle keys.** ArrowLeft and ArrowRight call a separate optional `onShift("left" | "right")`; `onMove` stays up and down.
- **The strip.** A kit element the parent places: `<DropStrip box={...} label="Columns 7 to 12" />`, dashed 1px opposite-token outline with a faint fill, the label said once per change in a status line. No motion.
- **Carried look** stays as polish 2 made it.
- States to cover: strip beside a block, strip in its own row, strip at 375 (none), the pair after the drop with one selected, a drag at the page floor.

## Out of scope

Free positioning, overlapping blocks, dragging between studies, resizing by dragging the strip, Gallery and the other full-width blocks pairing.
