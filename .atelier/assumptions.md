# Assumptions

## A1
- Choice: G1 exception, new selectors (no new tokens, no new classes). Widened, same rules: `.case-study :is(article, [data-puck-dropzone])` (display grid, row-gap, align-items), its `> *` rule, and the 12 `> [data-start="n"]` and 12 `> [data-span="n"]` longhands, plus `> [data-start]` margin and max-width. New: `.case-study [data-puck-dropzone]` (grid-template-columns: subgrid), `[data-puck-dropzone] > * > .editor-block[data-span]` (width auto, margin-left 0, from 768), `[data-puck-dropzone] > :has(> .editor-block > .divider-sm|md|lg)` (divider room on the grid item), `[data-puck-dropzone] > * > .editor-block:has(> .divider)` (margin-block 0). Removed: `.case-study [data-puck-dropzone] > * + *`.
- Why: criterion 1, 4, 5 and 10 name them; the divider pair is the one way the room stays the public page's once the grid item is the cms wrapper, not the frame.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A2
- Choice: `BlockFrame` gets `resizable` (default true) and `onResize` is optional on both the fixed and the non-fixed props, as criterion 9 says. A resizable frame with no `onResize` is allowed by the types and does nothing on a resize.
- Why: the narrowest type change that lets `resizable={false}` omit it; the cms window passes it either way.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A3
- Choice: the drop zone's divider margins move to the grid item with `:has(> .editor-block > .divider-*)`, so the cms wrapper (not the frame) holds them; the frame's own margins are zeroed there. The older stories, with the frame as the grid item, keep the old rule.
- Why: margins on the frame inside a grid item are contained by it, and a negative one shrinks the item and breaks the room below the rule.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A4
- Choice: one new stories file, `stories/CanvasGrid.stories.tsx`, holds a stand-in canvas (cms markup, local state) and every story of this ticket, with a public-markup copy beside it for the compare stories. Not a system component; stories only.
- Why: the spec asks for the cms markup mirrored exactly and for a public-versus-cms play; the old EditPage story stays as it is.
- Kind: invented-component
- Where: stories/CanvasGrid.stories.tsx
- Verdict:

## A5
- Choice: state names in the render plan map to stories: "pair stacked at 375" is the `PairStacked` story shot at all three widths (its play checks the stacked behaviour under 768 and the pair above it); "least room" uses the Text menu (the widest toolbar) with its settings popover, on a block at columns 11 to 12 after five filler blocks.
- Why: the harness shoots every target at sm, md and lg; the SPEC names no mode for the menu.
- Kind: unspecified
- Where: .atelier/render-plan.json, stories/CanvasGrid.stories.tsx
- Verdict:

## A6
- Choice: the "Words" block in the pair stories is a short prose of 4 repeated fixture sentences (from `fullDoc`'s own paragraph); the longest-string state uses `stress.quote` with its line breaks turned to spaces, in the 6-column half.
- Why: Data to cover names the stress text in `stories/fixtures.ts`; the quote is its longest prose (282 characters).
- Kind: unspecified
- Where: stories/CanvasGrid.stories.tsx
- Verdict:

## A7
- Choice: the "+" press check clicks it, types "text" in the picker and presses Enter; the stand-in inserts a Text block whatever type is picked.
- Why: criterion 11 cares where the block lands and that it has no placement, not what it is.
- Kind: unspecified
- Where: stories/CanvasGrid.stories.tsx
- Verdict:

## A8
- Choice: noticed and not done: `drop()` in `lib/puck/frames.tsx` ranks blocks by vertical middle, which two blocks in one row share (cms lane). The cms must also pass `resizable` to `BlockFrame`.
- Why: out of the site lane; listed for the PR's "For the cms window".
- Kind: unspecified
- Where: lib/puck/frames.tsx
- Verdict:

## A9
- Choice: the core task ("Put the text beside the picture.") names no control and no place, so the walk plan is blind on neither point; it starts on the `WholePage` story, where "Picture" and "Words" are the frames' names.
- Why: recorded because the frame names appear in the walker's outline.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict:
