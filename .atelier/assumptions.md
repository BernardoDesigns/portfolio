# Assumptions

## A1
- Choice: The image size controls are removed from `ElementTools`, which FloatingBar and PointerMenu share, so the old bar's image mode loses Inline, Wide and Full too. The `size` prop on both is still accepted and ignored.
- Why: the SPEC says the image tools hold no size control, and `ElementTools` is the one place both draw them. Dropping the prop would break `lib/puck/chrome.tsx` and `lib/edit/bar-state.ts`, which are the cms lane's.
- Kind: unspecified
- Where: components/editor/FloatingBar.tsx
- Verdict:

## A2
- Choice: The hover outline moves from the `.editor-block` wrapper to the block root (`.editor-block[data-edit-hover] > .editor-pick + *`), done in CSS with two rules. The cms keeps setting `data-edit-hover` on the wrapper, so `lib/puck/chrome.tsx` is unchanged. BlockFrame is unchanged.
- Why: the frame measures `children[1]` of the wrapper, the block root, so the outline drawn on that element is the same box by construction.
- Kind: unspecified
- Where: app/globals.css (hover rules next to the pointer dot block)
- Verdict:

## A3
- Choice: A placed Metrics uses `repeat(auto-fit, minmax(min(100%, 3.2 x --type-index), 1fr))` from 768px, so its cells keep room for a figure and wrap onto more rows. Unplaced Metrics, and placed under 768px, keep 2 then 4 a row.
- Why: the existing 4-up rule keys on the viewport, so a narrowed block would squeeze figures or break them mid-word. 3.2 type sizes fits "12,400+" (the longest value) at 1280.
- Kind: unspecified
- Where: app/globals.css (Metrics)
- Verdict:

## A4
- Choice: Before/After got no new CSS and keeps its two label columns, which wrap their words. (Revised: the Gallery part of this entry is superseded by A10, per criterion 4a.)
- Why: criterion 4 says "where its own rules already say so", and the SPEC asked for no new before/after rule.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A5
- Choice: New props, each `placement?: Placement` beside the existing props: SectionHeading, Quote, Metrics, Gallery, BeforeAfter. New story file `stories/Placement.stories.tsx` (title Blocks/Placed) with a `Scene` helper, no new component.
- Why: G1 exception names new props and exports for the log. Quote's Props type takes it inline, the other three take `BlockProps<...> & { placement?: Placement }` because BlockProps is the cms's.
- Kind: unspecified
- Where: components/blocks/*.tsx, stories/Placement.stories.tsx
- Verdict:

## A6
- Choice: Existing stories and tests that pressed Inline, Wide or Full were rewritten: EditPage `FirstPictureFull` is now `FirstPictureWider` (right point by keyboard, from 768) and `KeyboardOnly` uses Move down; CanvasGrid and PointerDot hover stories read the outline on the block root; editor-kit, pointer-menu and pointer-dot tests follow.
- Why: those controls are gone and the outline moved. Tests under tests/site are the site lane's.
- Kind: unspecified
- Where: stories/EditPage.stories.tsx, stories/CanvasGrid.stories.tsx, stories/PointerDot.stories.tsx, stories/FloatingBar.stories.tsx, stories/PointerMenu.stories.tsx, tests/site/*
- Verdict:

## A7
- Choice: Noticed, not done: `e2e/gate/resize.e2e.ts` (lines 80 to 89) still presses the Inline, Wide and Full buttons and will fail. It goes in the PR body under "For the cms window". (Revise pass 2: the dead preset plumbing in `stories/EditPage.stories.tsx`, `PRESETS`, the `inline/wide/full` branch in `act` and `matching`, is removed, and the bar no longer gets a `size` from the story.)
- Why: e2e is the cms lane.
- Kind: unspecified
- Where: e2e/gate/resize.e2e.ts, stories/EditPage.stories.tsx
- Verdict:

## A8
- Choice: A story at 375px shows a placed block at the full width, so `narrowed-gallery` at `sm` is pixel-identical to `default-gallery` (the harness warns). Left as is.
- Why: criterion 2 says every block stacks under 768px.
- Kind: unspecified
- Where: .atelier/renders/resize-every-block-site/
- Verdict:

## A9
- Choice: No motion baseline: the SPEC says no motion. The hover outline of a placed block is covered by the existing CanvasGrid HoverInAPair story, not a new one.
- Why: nothing moves; the real frame and drop zone are in that story.
- Kind: unspecified
- Where: stories/CanvasGrid.stories.tsx
- Verdict:

## A10
- Choice: A placed Gallery's images per row come from the component, not the stylesheet: `Gallery` writes `data-per-row` = max(1, min(its image count, 4, floor(span / 2))), only when placed. The stylesheet (from 768px) reads that attribute for the columns and for which images lose a side's padding, over the viewport-keyed `.gallery-3` and `.gallery-4` rules (lifted by a `.case-study` prefix, so the unplaced rules are untouched). Spans the SPEC does not list follow the same half-the-span rule: 5 gives 2, 7 gives 3, 9 to 11 give 4. Those, and a gallery with a count that does not divide its row, get cells of equal tracks, so only the spans 12, 8, 6, 4 have every image exactly 2 or more columns on seams.
- Why: the count cap needs the image count and CSS cannot take a minimum of two numbers inside `repeat()`; the span is the placement the component already holds. A new data attribute on one block, no new component.
- Kind: unspecified
- Where: components/blocks/Gallery.tsx, app/globals.css (Gallery), tests/site/blocks.test.ts
- Verdict:

## A11
- Choice: Touching text blocks (4b) are detected in CSS alone, by attributes: a placed block B at start k touches placed block A just before it in the DOM when A's start plus A's span equals k. Selectors cannot add, so the stylesheet lists, for each k from 2 to 12, every (start, span) pair that ends at k - 1 (66 pairs), and sets `--touch-right: var(--block-gap)` on A (`A:has(+ B)`) only. (Revise pass 3, Bernardo's ruling: the old `--touch-left` half on B is gone.) One rule then pads the text blocks (`.rich-text`, `.section-heading`, `.quote`, `.metrics`, or on the editor canvas the wrapper that holds one: `:has(> .editor-block > text block)`) with `padding-right: var(--touch-right, 0)`, a full block gap, on the placed element itself (the block root live, the drop zone's wrapper in the editor; the frame hugs the padded box either way). Only direct children of the article or the drop zone are padded. B gets nothing, text or not.
- Limits: it sees only the block right before or after in the DOM, so a block that touches a neighbour that is not its DOM sibling (a tall left block with two stacked blocks beside it, the second of which is not the next sibling) gets no padding on that side; a neighbour in a different row of the grid but ending in the same column does count when it is the adjacent sibling and the next one starts at the following column, which only happens in the same row because auto-placement keeps a later column in the row. It needs `:has()`, supported in every browser the site targets. Spans past 12 or starts that do not match a pair are ignored. A block whose neighbour has a gap column between gets nothing.
- Why: no third attribute on the blocks (the editor wrapper is the cms's, `lib/puck/frames.tsx`), and no JS.
- Kind: unspecified
- Where: app/globals.css (after the placement rules)
- Verdict:

## A12
- Choice: The direction's placed-block motif (docs/direction.md, "The placed block") now names all eight blocks and carries the placed gallery's images per row (4a) and the padding between touching text blocks (4b), as the SPEC's scope permits.
- Why: the Critic noted the line named only text, image and video.
- Kind: unspecified
- Where: docs/direction.md
- Verdict:

## A13
- Choice: The touching-text and flush-gallery checks are in the plays of the existing `QuoteBeside` and `GalleryBeside` stories (the same scene: a Text block at 1 to 6 and the block at 7 to 12 touching it), so they have no render target of their own. Placed gallery shots are `placed-beside-gallery` (span 6, 3 a row) and `narrowed-gallery` (span 4, 2 a row); the touching text pair is `placed-beside-quote`.
- Why: a separate story would draw the identical picture.
- Kind: unspecified
- Where: stories/Placement.stories.tsx, .atelier/render-plan.json
- Verdict:
