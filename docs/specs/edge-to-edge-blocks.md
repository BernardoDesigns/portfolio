# A block as wide as the page

Bernardo, Dec 30, 2026, with a screenshot of Casetext's first image on all 12 columns, its sides cut off:

> I think we need to allow for a block to be as wide as the page itself so wide images dont get cropped at their edges like this.

## Why the image was cut

The 12 columns are the content frame: 1280px at most, with a gutter on each side. A block could not be wider. He wanted the image larger, so he pulled its bottom point down; the box grew taller than the picture's own shape at that width, and a picture fills its box, cropped from the middle. Wider is the only way to make it larger and whole.

## What it is

- A block can be **edge to edge**: it reaches both edges of the window, past the gutters. It is one more stop after "columns 1 to 12", on both sides at once.
- Stored on the block's placement: `{ start: 1, span: 12, edge: true }`. Only on a placement of all 12 columns. Left out, nothing changes for any stored block.
- The blocks that carry pictures take it: Image, Slide show, Video, Before and after, Embed. Text, a section heading, a divider and a spacer stay inside the columns.
- It holds at every width, phones included: there the block loses its gutter.

## On the page

- The block's root carries `data-edge`. Its side margins are minus the frame's gutter (`--frame-edge`), so it is as wide as the window and its picture with it.
- The caption stays where captions are: centered, under the picture, inside the columns.
- A picture's `sizes` says the whole window, so the browser picks a file wide enough.
- The box keeps its shape (`shape`, width over height). Wider, the same shape is taller, so a block set edge to edge grows on both axes.
- The rest of the row is the block's alone, as with any 12 column block.

## In the editor

- The side points (the four corner points move the sides) take it: drag a point out past the columns, more than half way to the window's edge, and the block is edge to edge. Drag a point back in and it is on columns again, the other side on column 1 or 12.
- Keys: on a block that is on columns 1 to 12, Left on a left point or Right on a right point sets it edge to edge. On an edge to edge block, the opposite key brings that side in by one column.
- The live line says "Edge to edge" in place of "Columns 1 to 12 of 12".
- The frame's line and points sit on the block's box, which is now the window's width. The points on a window edge are drawn inside it so they can be pressed.
- A block that cannot take it (text and the rest) stops at column 1 and 12 as before.
- Under 768px the canvas has no side points (blocks stack), so it is set on a wider canvas and shows on every width.
- A block carried by its handle to a place beside another block gets columns there, as before, and is no longer edge to edge.

## Not in this

- One side only (a block that runs off the right edge alone).
- The case study header, home and Photography.

## Gap test

1. Does any stored block move? No: `edge` is new and optional.
2. Does the page scroll sideways? The margins are the frame's own gutter, measured from the same `100vw` the frame is centered by, so the block ends where the frame's padding ends. Tested at 390, 744, 1280 and 1600 wide.
3. Can he get back? Yes: a point dragged in, or the key.
4. Can the points be reached at the window's edge? They are drawn inside it.
5. What does a save refuse? `edge` on anything but start 1, span 12.
6. Does the enlarged view still open from an edge to edge image? Yes, it grows from the image's own box.
