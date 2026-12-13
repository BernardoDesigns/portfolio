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
- Choice: Gallery and Before/After got no new CSS. A narrowed Gallery keeps its viewport-keyed 2, 3 or 4 columns (whole cells, smaller images); Before/After keeps its two label columns, which wrap their words.
- Why: criterion 4 says "where its own rules already say so", and the SPEC asked for no new gallery rule.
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
- Choice: Noticed, not done: `e2e/gate/resize.e2e.ts` (lines 80 to 89) still presses the Inline, Wide and Full buttons and will fail. `EditPage.stories.tsx` keeps its now-unused preset plumbing (`PRESETS`, the `inline/wide/full` branch in `act`).
- Why: e2e is the cms lane. The story plumbing is harmless and out of the SPEC's ask.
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
