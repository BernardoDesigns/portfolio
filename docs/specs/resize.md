# Resize: blocks on the 12 columns

cms lane. Light ceremony: unit tests and one e2e as proof, a code-only Critic, no screenshots. Rendering is the site lane, see "For the site window" below.

Bernardo's calls (Dec 12): a block resizes by its corner points, which snap to the 12-column seam grid. A block sits beside the previous one when their columns don't overlap, and everything stacks on phones.

## Promises

1. **A block can store where it sits, and old studies don't change.** RichText, Image and Video take an optional `placement: { start, span }` (whole numbers 1 to 12, with `start + span - 1 <= 12`). Without one, a block keeps today's placement, so no stored study changes and no migration is needed (the schema version stays 1). Other block types refuse it.
   - It's called `placement`, not `layout`, because Gallery already has a `layout` prop (`"grid"`).
   - A draft never fails on it: it's either absent or written by the editor in range.
2. **Resizing in the editor writes it, one undo step per gesture, and it autosaves like any edit.**
   - **Points:** dragging a corner point writes the columns as it goes, and letting go makes the whole drag one history step. Each press of the kit's arrow keys on a point is one step. Puck keeps only the last of steps taken within 250ms of each other, so fast repeated presses undo together.
   - **Header and other blocks:** the header and blocks without a placement in the schema keep their points, but the points set nothing. The site ask below covers them.
   - **Image presets:** Inline, Wide and Full come off the bar's disabled list. Each one writes its size and its columns in one step:

     | Preset | start | span | Matches the class on a wide screen |
     | --- | --- | --- | --- |
     | Inline | 2 | 8 | reading columns, 2 to 9 |
     | Wide | 1 | 10 | wide |
     | Full | 1 | 12 | full |

   - **Which preset reads pressed:** the one matching the stored columns, or none for any other span. A block with no placement shows its `size`.
   - **One change on tablets:** a preset now holds its columns from 768px up. Before, Inline read 8 columns and Wide 10 between 600 and 1023px.
3. **The canvas carries the placement where the site's grid can place it.** Each block's wrapper (the drop zone's child) gets `data-start` and `data-span`. Until the site's grid lands, the kit's own `start`/`span` props on BlockFrame draw the width and starting column from 768px up, one block per row.

## For the site window

The contract. Nothing here is built in the site lane by this PR.

- **Public page.** `RichText`, `Image` and `Video` receive an optional `placement?: { start: number; span: number }` prop. The block's root element (`div.rich-text`, `figure.block-image`, `figure.video`) gets `data-start={start} data-span={span}` when it's set, and nothing when it isn't. No style attribute and no script. `lib/puck/config.tsx` already passes `placement` to `Video`. RichText and Image get every prop from Puck.
- **Row rule, from 768px.** The study's `article` becomes a 12-column grid on the seams:
  - A block with a placement is placed by longhands, so the two sets of selectors don't override each other: 12 `[data-start="n"] { grid-column-start: n }` and 12 `[data-span="n"] { grid-column-end: span n }`.
  - A block without one (and the header) takes `grid-column: 1 / -1` and no `grid-row`, so it is always alone in its row.
  - Items take `align-self: start`, so a short block beside a tall one keeps its own height.
  - With sparse auto-placement, a block sits beside the previous one when it starts to the right of it and overlaps nothing already in that row. Otherwise it starts a new row.
  - That is Bernardo's "columns don't overlap", plus one call I made: the row reads left to right in page order. A block placed left of the one before it starts a new row, so screen reader order and visual order never disagree. Say if you want the other reading.
  - Below 768px everything is one column in page order, and placement is ignored.
- **Inside a placed block.** The block fills its columns, so the class max-widths (`.block-image-inline` and `-wide`, the reading width on `.rich-text`) give way to the placement when it's set.
- **Editor canvas.** The canvas can't show blocks side by side without site changes. Today it shows width and starting column only.
  - The grid goes on `.case-study article [data-puck-dropzone]`, and its children (the wrappers with `data-start` and `data-span`) are the grid items, with `align-self: start` so the frame and points never draw over empty row height. The header sits outside the drop zone and needs no change.
  - BlockFrame's own `.editor-block[data-span]` width and margin-left rule must stop narrowing a block the grid has already placed: fill the item instead.
  - `seams()` in `components/editor/BlockFrame.tsx` must measure columns against the drop zone (the grid), not against `wrap.parentElement` (which becomes the narrow grid item). Otherwise the points read and write wrong columns.
  - Once the drop zone is a grid with a row gap, the cms drops the per-block `marginTop` in `lib/puck/frames.tsx` in a small follow-up. Tell me when the site PR is up.
- **Kit asks.**
  1. A way for BlockFrame to draw no points: `resizable={false}` or similar, for the header and the seven block types without a placement. Today their points take a press and do nothing.
  2. The handle vs points overlap from Step 0: `app/globals.css` 1430-1530, `BlockFrame.tsx` 156-171 (already with the site window).

## Tests

- `lib/content/__tests__/layout.test.ts`:
  - Placement is optional in both modes, and kept on text, images and videos.
  - It refuses start 0, span 13, an end past 12, fractions, extra keys, and placement on a Quote.
  - The preset table, and which preset reads pressed.
- `e2e/gate/resize.e2e.ts`, on a throwaway study made with New and deleted at the end:
  - A point's arrow key writes `data-start` and `data-span`.
  - A pointer drag on the left point, over moves more than 250ms apart, lands two columns in and is one Undo step.
  - Wide on a new Image writes span 10 and reads pressed. A key on its point unpresses it, and Full writes 12.
  - A reload keeps both blocks' columns.

## Out of scope

Rendering (site lane, above). Galleries, quotes and the other block types (no placement yet). Vertical size: the frame never sets a height.

## Edge to edge

Since Dec 30, 2026 a block that carries pictures has one more stop past columns 1 to 12: as wide as the window. See `docs/specs/edge-to-edge-blocks.md`.
