# Assumptions

## A1
- Choice: `stress.alt` did not exist in `stories/fixtures.ts`; I added it, the longest alt in `content/` word for word (447 characters, from case-studies/smart-contracts.json).
- Why: the SPEC names it as the fixture source for the longest string, and it must be real data.
- Kind: unspecified
- Where: stories/fixtures.ts
- Verdict:

## A2
- Choice: "cut to 60 characters with …" is read as 60 characters of alt, then the ellipsis (so 61 characters of name text at most). Counted in code points, and a whitespace-only alt counts as no alt.
- Why: the SPEC tests exactly-60 and 61; this reading keeps a 60-character alt whole.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx (blockLabel)
- Verdict:

## A3
- Choice: `blockLabel` lives in BlockFrame.tsx, exported beside it, because keys.ts is fenced.
- Why: lead's instruction.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A4
- Choice: `Props` is a union on `fixed`: a fixed frame has the five callbacks optional, a non-fixed one still requires them. The old call shape in lib/puck/frames.tsx (no `fixed`, no-op callbacks) still typechecks. Stories derive their non-fixed props with `Extract`.
- Why: keeps a non-fixed frame honest, as the SPEC allows when readable.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx, stories/BlockFrame.stories.tsx
- Verdict:

## A5
- Choice: the canvas width change is watched by also observing the canvas document's root element; the ResizeObserver stays the global one (it observes elements in another document).
- Why: a canvas that narrows alone moves no box the frame already watched.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A6
- Choice: `held` ref: a lostpointercapture counts as a cancel only while the handle is held; the carried state is cleared, and a held drag cancelled, when the handle goes (deselect, stacked, fixed); see A17.
- Why: criterion 3 and 4, so data-carried can never stick and onDragEnd never runs twice.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

## A7
- Choice: CSS classes and rules added: `.editor-block[data-carried]` (grabbing cursor, also on its handle) and `.editor-block[data-carried] > .editor-pick + *` (fill and shadow, on the block's box; see A16) beside `.editor-block`; `.editor-point[data-corner^="t"]::before`, `[data-corner^="b"]::before` and `[data-flush]::before` beside the left points' patch. No new tokens.
- Why: G1 exception lists every new class and token.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A8
- Choice: a flush top left point (a block under 28px from the page top) keeps the whole 44px patch, because its whole hit area stands inside the block and a press on its dot or centre must still resize. On a one-line block at the page top the handle therefore loses the tab's right 9px over that point's height. The cms editor has the header there, which is tall, so no overlap.
- Why: the pinned rule has no outside part for a flush point; the nearest thing that keeps the dot-and-centre promise.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A9
- Choice: the pinned "9 by 4px slivers" measured differently: the sliver is 9px of patch plus the dot's 1px outline (hit-tested), so 10 to 11 columns in samples, and its height is (36 - block height) / 2: 4.6px at 768 (line 26.8px) and 2.7px at 1280 (line 30.6px). It is 4px only on a 28px line. The CSS is the pinned rule (patch only outside the top and bottom edges); the play asserts at most 11 by 5 and that everything between the edges is the handle's.
- Why: the owner can rule on whether 9 by 4 meant a 28px line.
- Kind: unspecified
- Where: stories/BlockFrame.stories.tsx (OneLineTabFace)
- Verdict:

## A10
- Choice: `InCanvas` in BlockFrame.stories.tsx, a story-only helper: an iframe (srcDoc), the page's style and link tags cloned in, the frame portalled into its body.
- Why: proves criterion 2 in a real browser; no component of the system fits.
- Kind: invented-component
- Where: stories/BlockFrame.stories.tsx
- Verdict:

## A11
- Choice: the whole-page story's three images get an alt each (the sample's, none, `stress.alt`), and the picker's new Image has no alt, so every frame name differs. EditPage's header frame is a separate `headerFrame` with `fixed`.
- Why: criterion 5, "no two frames on that page share a name".
- Kind: unspecified
- Where: stories/EditPage.stories.tsx
- Verdict:

## A12
- Choice: tests/site/editor-kit.test.ts: the shadow-selector list test now expects `.editor-block[data-carried] > .editor-pick + *` between `.editor-surface` and `.pointer-dot`. That line may conflict with PR 92 at merge.
- Why: the carried look is a second place that takes the one shadow.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts
- Verdict:

## A13
- Choice: "drag cancelled" has a `play-drag-cancelled` target in the render plan, as a play run only (the harness runs plays by rendering), not as a state to judge. Play-only targets (`play-*`) cover every other BlockFrame and whole-page story so the plays run at 375, 768 and 1280.
- Why: the SPEC says proven by a play, not a render; the harness is the only runner.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict:

## A14
- Choice: the carried and drag plays return early under 768, where the handle is not drawn.
- Why: no handle, nothing to carry.
- Kind: unspecified
- Where: stories/BlockFrame.stories.tsx
- Verdict:

## A15
- Choice: the Core task names a place ("the divider"); the walk is not blind on that point. The walk plan starts on the whole-page story's iframe URL.
- Why: per the walk-plan rule.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict:

## A16
- Choice: pass 2: criterion 4 says ".editor-block has" the fill and the shadow. The wrapper spans the whole 12-column row while the block sits on fewer columns, so the paint is drawn on the block's own box inside it: `.editor-block[data-carried] > .editor-pick + *` (`background-color: var(--ground)`, `box-shadow: var(--editor-shadow)`). `data-carried` and the grabbing cursor stay on `.editor-block`; the cms wrapper is untouched. Owner to rule on the wording.
- Why: the lifted shape must be the box the frame's outline is drawn around. A block with its own fill (not draggable today: the fixed header is the only one) would have it replaced by the ground while carried.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A17
- Choice: pass 2: when the handle goes while held (deselect, stacked, fixed, unmount), the frame runs the same cancel as a pointercancel (`onDrag(0)`, then `onDragEnd()`, once), through a ref to the latest render's cancel so the cleanup calls current callbacks.- Why: "Cancel means nothing moves"; the parent's drag must not stay open.
- Kind: unspecified
- Where: components/editor/BlockFrame.tsx
- Verdict:

Noticed and not done: lib/puck/frames.tsx still passes no-op callbacks and calls BlockFrame without `blockLabel` or `fixed` (cms lane).
