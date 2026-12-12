# W2b: kit B in the real editor

Kit B (`components/editor/`: BlockFrame, AddBlockLine, BlockPicker, SettingsPopover, PR #61) mounts on the Puck canvas in `lib/puck/` and `app/edit/`. Presentational pieces stay the site lane's; this ticket only wires them.

## Split

Too big for one PR, so four slices, riskiest first. Each restarts from the newest main once the one before it merges.

- **A, `frames`:** BlockFrame around every block, selection by pointer and keyboard, the Esc root handler, reorder by handle.
- **B, `add`:** AddBlockLine between blocks and BlockPicker.
- **C, `settings`:** SettingsPopover, study level and block level.
- **D, `image`:** image mode (Replace, Alt, Caption), media e2e back on, the italic class on the canvas `<main>`s.

Resize is not wired in any slice. BlockFrame mounts without `start` and `span`, so the block keeps its public layout. Storing columns is the next ticket.

Preview and Discard draft stay under the menu until the kit ships those items.

## How it mounts

Puck wraps each block in its own `div` with a click listener, an overlay and its drag and drop. Every block is set `inline: true` and its `dragRef` is never attached, so Puck draws none of that. BlockFrame is the wrapper instead, inside one plain `div` that keeps a block's clicks from reaching Puck's preview (which deselects on any click it gets). Puck's inline text fields select their block themselves, as before.

The header is not a block in Puck's data: it gets its frame in C, with the study settings.

## A: criteria

1. Every block on the canvas sits in a BlockFrame, labelled with its name in words ("Section heading", "Text", "Image", "Before / after"…).
2. A pointer press on a block selects it. Tab reaches each block's frame in page order; Enter or Space selects. The bar shows the block's mode (Block tools, Image tools).
3. Esc on the selected frame, the handle or a point deselects it and focus returns to the frame. With a layer open it closes the layer instead and the block stays selected (the kit's Esc contract, point 3).
4. One `onKeyDown` on the edit root (around the bar and the canvas) sends Esc to the open layer from any other canvas stop. In A the only layer is the page menu.
5. Block mode keeps working: Move up, Move down, Duplicate, Delete, Done.
6. Up and Down on the handle move the block one place through Puck's `move`. A pointer drag on the handle moves the block where it is let go, through the same `move`; the block follows the pointer while held.
7. A click on the canvas outside any block still deselects.
8. Text mode, the page menu and the rest of W1 and W2a behave as before: the e2e gate passes.

Proof: unit tests for the reorder maths and the config wrap; `bar.e2e.ts` gains frame selection by keyboard, Esc, and handle reorder by keys and by drag.

## B: criteria

1. Every block has the kit's AddBlockLine under it, passed as BlockFrame's `after`. "+" opens the BlockPicker there; the picked type goes in just after that block, is selected, and its frame takes focus.
2. A new block starts empty (one set of defaults per type, `lib/puck/new-blocks.ts`), and every type saves as a draft. Publish asks for the rest, as before.
3. An empty page keeps one add line at the top of its blocks, so the last block can be deleted and the page filled again.
4. Esc in the picker closes it, adds nothing, and focus goes back to "+". Tab closes it too. The bar gets `pickerOpen`, so Esc from the bar closes the picker first.
5. One layer at a time: opening the picker shuts the page menu, and the page menu shuts the picker. The edit-root Esc closes whichever is open.
6. Backspace and Delete keep Puck's delete hotkey on a selected block whose frame or handle has focus (undoable; owner's call), and never fire while the caret is in text or in the picker's field.
7. On the canvas each block after the first keeps the page's block gap, so the add line sits on a seam as it does in the kit.
8. `bar.e2e.ts`'s Redo flake is found and fixed.

Proof: a unit test that a fresh block of every type saves as a draft; `picker.e2e.ts` for 1, 3 to 6; the gate repeated for 8.

## C1: criteria

C is split: C1 is the study's settings and the header's frame, C2 the block settings.

1. Page > Settings opens the kit's SettingsPopover, "Case study · Settings", in place of the placeholder line. It is one layer: it shuts the page menu and the picker, and they shut it. Esc from the popover, the bar or the canvas closes it.
2. Fields: slug, hidden, order, promise (first and second part), hover line. Each change is a root change, so it autosaves and undoes like any edit.
3. The slug is read only, with a one-line note. No store can rename a study yet (the draft, the published file and its media all key on it), so renaming is a follow-up, not part of this slice.
4. Empty optional values never block a draft save: an empty hover line, or both promise parts empty, leave the field out. Order lands only as a whole number; a half-typed one keeps the last.
5. The header sits in a BlockFrame, "Case study header". Selecting it (press, or Enter or Space on its Tab stop) puts the bar in block mode with Move up and Move down disabled; Duplicate and Delete do nothing. Its Settings open the study's popover. Esc, Done, a press elsewhere on the canvas or selecting a block let it go.
6. The header has the add line under it, which puts a block first. It replaces B's empty-page line.

Proof: `settings.e2e.ts` (set, save, reload, empty fields, the header's frame and line); `studies.e2e.ts` opens the popover from the menu.

## C2: criteria

1. The bar's Settings, in block mode, opens "<Block> block · Settings" for the selected block. Image mode has no Settings button: its Alt text and Caption open the same popover with that field focused.
2. Video: the Vimeo link, looked up on Enter or leaving the field. A found link is stored in full and fills the id, hash, aspect and poster. A refused one stays in the field only, with Vimeo's reason, and the block is left as it was. Plus Loop quietly (the block's mode).
3. Image: alt text and caption. Metrics: the method footnote.
4. A block with nothing here says "Nothing to set for this block yet."
5. Each change replaces the block in place, so it autosaves and undoes like any edit. An emptied caption or method is left out, so it never blocks a draft save.
6. Esc closes the popover and focus goes back to the bar control that opened it (Settings, Alt text or Caption), or to Page when the page menu did. Choosing another block puts the popover away and focus stays on that block.
7. No link field: no block's data has a link (see the PR). Image replace and in-place alt and caption are D.

Proof: `block-settings.e2e.ts` (each field, a refused Vimeo link, emptied fields, reload).

## D: criteria

1. Image mode's Replace image opens the file chooser in the press itself, and the Image block's popover with it; the chosen file uploads through the popover's image field. The popover holds the image's file, its upload note and its alt text, then the caption.
2. An upload goes to the media route under the study's slug, re-encoded there. It lands on the block as it is then: alt or caption typed meanwhile stays. Only the newest pick lands, and none once the popover is gone.
3. The cover uploads from the study's settings (Page > Settings, or the header's Settings). A Gallery's settings hold its images: add, remove, upload, alt text each.
4. Uploads are site paths (`/media/<slug>/…`), private until published, and published along with the study.
5. Esc returns focus to Replace image when it opened the popover.
6. Archivo Italic's variable is on the case study's `<main>` in the canvas, as on the public page. The sign-in view waits on the site lane: `tests/site/tokens.test.ts` allows only the case study layout to import the italic from `app/`.
7. Resize stays unwired.

Proof: `media.e2e.ts`, off fixme, on its throwaway copy (cover upload held while alt is typed, Replace image through the file chooser, reload, signed-out 401, publish carries both, the italic variable on the canvas).
