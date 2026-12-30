# Underline, wider new text blocks, several blocks picked at once

Bernardo, Dec 29, 2026:

1. "I want to add an underline icon to the text formatting menu"
2. "the default text block size should be wider, look to how I made them in the first case study in the index row and then match that width and column placement"
3. "It would be nice to shift click to select multiple content blocks and duplicate them"

## Underline

- A new mark, `underline`, in rich text: the text tools get an Underline tool (a drawn U on its line) between Italic and Link, pressed where the caret is underlined. Cmd or Ctrl+U works too (Tiptap's own).
- Stored as a Tiptap mark like bold and italic (the schema takes any mark type). On the page it is a `u` element.
- Every rich text editor gets it, since they share one list (`lib/puck/rich-extensions.ts`): a case study's text and summary, and home's bio.
- A link is underlined too, and since PR 335 it is pink, so underlined words in the type color do not read as a link.

## A new text block's columns

- The first study in the index is Atelier. Its text blocks sit on columns 3 to 10 (start 3, span 8), as nearly every text block in every study does. A new text block starts there. It was start 3, span 7.
- A new case study's starting text block is stored on those columns too (`lib/edit/studies.ts`); it had none stored, so the page drew it full width while the canvas drew it on 3 to 9.
- On the public page no stored text moves. In the editor, a stored text block with no columns of its own is drawn on a new block's columns, as before, which are now 3 to 10: one such block exists in his studies (Don't Flip the Switch, its first text). The public page draws that block as it did.
- A text block read from an old file with no columns (migration v3) keeps the 7 columns it was given then (`placementOnRead`).

## Several blocks picked

- A shift click on a block picks it together with the selected block; each further shift click adds a block, and a shift click on a picked block lets it go. With fewer than two there is no picking.
- Picked blocks wear the selected frame's line. The one clicked last is Puck's selected block: it has the frame, and the menu hangs from it.
- While several are picked the menu has three tools: up, down (added Dec 30, below) and "Duplicate N blocks". The copies go in together under the last picked block, in page order, as one step in history, and are the picked ones afterwards.
- A shift click that picks moves focus to the selected block's frame, so a caret in another block's text is let go and the menu is the group's.
- The picking ends with a plain click on any block or on the ground, with Esc, or when the selected block is no longer one of them (a delete, an undo).
- A shift click inside text that is being typed still reaches to the caret, as in any text field, and picks nothing. So does a shift click on the add line, in an open layer, on a resize point or on the grip: there it is a plain click, and ends the picking.
- Mouse and keyboard-with-mouse only: a touch screen has no shift click.

## Gap test

1. Does a wider default move text already on a page? No: `placementOnRead` freezes what an old file gets.
2. Where do the copies go when the picked blocks are apart? Together under the last of them, keeping their order.
3. What ends the picking? Anything that would have changed a single selection.
4. Does a shift click in text break reaching to the caret? Not while that text has focus.
5. Does Undo take the copies back one at a time? No, all at once.
6. Is the picked look new? No: it is the selected frame's line, on the block's own box.
7. Delete or drag several? Not asked for; not built. Moving several with the arrows: Dec 30, below.

## Assumptions

- A1: "the first case study in the index row" is Atelier, first in the home index.
- A2: several picked blocks get Duplicate only; Delete and move stay one block at a time. (Move came on Dec 30, below.)
- A3: the copies land together under the last picked block.
- A4: underline is offered wherever bold and italic are, the bio included.

## Several picked blocks moved with the arrows

Bernardo, Dec 30, 2026:

> I want to be able to shift click multiple content block and move them with the up and down arrows as well as the duplicate we added the other day

- The group's menu gets the block menu's two arrows in front of "Duplicate N blocks", named "Move N blocks up" and "Move N blocks down".
- A press moves every picked block one place (`withMoved` in `lib/puck/picked.ts`). They move as a set: blocks picked apart stay as far apart, and the block they pass ends up on their other side.
- The group stops at the page's ends. With its first block at the top, up is disabled and nothing moves; with its last at the bottom, down is. Picked blocks never close up on each other.
- One press is one step in history. The blocks stay picked, and the frame and the menu stay on the block they were on.
- The grip on the frame (its drag, and the arrow keys on it) still moves the one framed block, as before.
- Places are the page's order, as for one block: a block beside another in a row trades places with it.

### Gap test

1. Picked apart, do they come together? No: each goes one place.
2. What happens at the top or the bottom? The arrow is disabled; none moves.
3. Does Undo take the move back one block at a time? No, all at once.
4. Does the picking survive the move? Yes, and the frame stays on the same block.
5. Do the arrow keys on the keyboard move them? No: "arrows" is read as the menu's two, the ones that move one block today.

### Assumptions

- A5: "the up and down arrows" are the menu's two arrow tools, not the keyboard's arrow keys.
- A6: blocks picked apart keep their gaps and do not gather.
- A7: no new look, so no sketch: the same two glyphs the block menu has.
