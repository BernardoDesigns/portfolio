# Assumptions

## A1
- Choice: The slider is a new client component, `BeforeAfterBox`, in `components/` (not `components/blocks/`). `BeforeAfter` stays a server component that wraps it.
- Why: the Puck render passes a `puck` prop of functions, which cannot cross to a client component, so the block itself must stay on the server. cms's `adapter.test.ts` also pins `Video.tsx` as the one client file inside `components/blocks/`.
- Kind: invented-component
- Where: components/BeforeAfterBox.tsx, components/blocks/BeforeAfter.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A2
- Choice: New glyphs `PlayGlyph`, `PauseGlyph` and `GripGlyph` (two chevrons) in `components/icons.tsx`, drawn with the file's own `glyph` helper on the 24px grid at 1.5px stroke. G1 lists them because no manifest exists.
- Why: criterion 4.
- Kind: invented-component
- Where: components/icons.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A3
- Choice: New classes (G1 list): `video`, `video-box`, `video-facade`, `ba-box`, `ba-handle`, `ba-line`, `ba-grip`, `ba-labels`, `ba-label-after`, and `ba-p0` to `ba-p100` (the server render's start, one class per whole percent). Plus the token `--video-inset` and the property `--ba-pos`.
- Why: criterion 21 asks for the start to be picked by a class, so there is one class per whole percent, written out by hand (CSS is not counted).
- Kind: invented-component
- Where: app/globals.css
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A4
- Choice: `--ba-pos` is a plain number from 0 to 100. The line's centre sits at `2px + (100% - 4px) * pos / 100`, and the native thumb is 4px wide, so the pointer, the line and the image edge share one mapping and the 4px line stays inside the box at 0 and 100. So the divider is up to 2px from the exact percent at the ends (at 100 it is 2px short of the right edge).
- Why: criterion 17 (handle fully inside the box) and criterion 13 (value = distance in percent) pull apart by 2px at the ends. I kept the handle inside.
- Kind: unspecified
- Where: app/globals.css (`.ba-box`, `.ba-line`, `.ba-grip`)
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A5
- Choice: The grip is centred on the line and clamped to stay inside the box, so near either end it slides off the line's centre but always covers the line.
- Why: a 44px grip centred on a line at 0 or 100 would hang 22px outside the box.
- Kind: unspecified
- Where: app/globals.css (`.ba-grip`)
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A6
- Choice: A press sets pointer capture on the range input (`setPointerCapture`) so the grabbing cursor and the drag hold when the pointer leaves the box. I could not check the cursor outside the box in a headless render, so it is on the owner's hand check.
- Why: C77 and criterion 14.
- Kind: unspecified
- Where: components/BeforeAfterBox.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A7
- Choice: The range input is made invisible with `appearance: none` and transparent track and thumb, not with opacity, and its own focus outline is removed with `.ba-box input:focus` (not `:focus-visible`), because the ring is drawn on the grip and a test pins one `:focus-visible` rule in the sheet.
- Why: criterion 23 and the S5 test forbid opacity; criterion 16 puts the ring on the grip.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A8
- Choice: The two BeforeAfter labels are `<p>` in a two-column grid (the after label takes column 2), each with 1rem right padding, not `figcaption`.
- Why: there is no figure around them, since the group is the block's one landmark. The padding keeps a long before label from running into the after label's seam.
- Kind: unspecified
- Where: components/blocks/BeforeAfter.tsx, app/globals.css
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A9
- Choice: On the player facade the button's hit area is a `::after` over the whole box, and the button is placed by margins inside a grid (the box), not by absolute offsets, so `::after` resolves against the box. The `Button` component takes no className (its `...rest` would replace `btn`), so the button's placement and fill are descendant rules under `.video-box`.
- Why: criterion 5, and `Button` is shared.
- Kind: unspecified
- Where: app/globals.css (`.video-box`, `.video-facade`), components/blocks/Video.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A10
- Choice: The /work separator is `main > ol > li > a > span:not([class])::before { content: "/ " / "" }`, placed in the sheet before the case study section. The page's `main` has no class, and this is the only classless span in a list link in the app. The story draws the same markup from fixtures (the page reads the content folder), so it checks the separator but not the page.
- Why: criterion 27 and 28. The case study section's tests allow only two `content` values.
- Kind: unspecified
- Where: app/globals.css, stories/WorkList.stories.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A11
- Choice: `tests/site` changes: the token whitelist gains `rule-outline` and `rule-divider`; the "scales images" test allows exactly one `object-fit: cover; object-position: center` (on the after image); the "ground painter" test leaves out the video button's and the grip's fills, which the direction now names. The "style attribute" test no longer skips Video and BeforeAfter.
- Why: criteria 12, 16, 29, 31.
- Kind: unspecified
- Where: tests/site/blocks.test.ts, tests/site/tokens.test.ts
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A12
- Choice: The Next line in `docs/atelier-status.md` reads that the next site ticket is Bernardo's to name and that cms can now make Quote's attribution and role inline fields.
- Why: the SPEC says to move the Next line on and names no ticket. The Owed line is the SPEC's wording.
- Kind: unspecified
- Where: docs/atelier-status.md
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A13
- Choice: BeforeAfter labels stand-in: "Before the redesign, March 2023" and "After the redesign, June 2023". The mismatched pair is `notes-before.png` (3 by 2) with `clinic-detail.png` (16 by 9). The loop Video is the field notes video with `mode: "loop"`.
- Why: the SPEC's Data to cover.
- Kind: unspecified
- Where: stories/fixtures.ts
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A14
- Choice: Quote's widening types `attribution` and `role` as `string | ReactElement` in `Quote.tsx` only. Two strings are joined into one text node, so the real server render has no `<!-- -->` between them and matches today's markup.
- Why: criteria 24 to 26.
- Kind: unspecified
- Where: components/blocks/Quote.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A15
- Choice: Motion. The render harness does not film Storybook targets, so every transition's checks are `not-checked` and no strip is written. The motion blocks are in the plan anyway (shots limited to light at sm). `loop-start` has no block: the SPEC marks it not filmable. No motion baseline was made: the stories did not exist before this build and the source was edited before the plan could be rendered. The SPEC has no G11 exception line for this (F50).
- Why: README, Motion mode, last bullet.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A16
- Choice: Stuck on cms's `lib/puck/__tests__/adapter.test.ts` line 87, which still pins `<button type="button">Play video</button><figcaption>Sample video.`. Criterion 3 (a glyph inside the Button) and criterion 1 (a box around poster and player) make that string impossible: the button holds an svg and a box div closes before the figcaption. I did not touch the test (cms lane). One test fails in the full run because of it.
- Why: lane rule, and the instruction that the other cms tests pass unchanged.
- Kind: unspecified
- Where: lib/puck/__tests__/adapter.test.ts
- Verdict: right when written, stale since. The cms window loosened that test on 2026-12-10 (PR #31) and the full run then passed, 434 of 434. Finding 2 at the wrap on 2026-12-11, carried.

## A17
- Choice: The walk plan starts on the BeforeAfter slider-start story URL, as the SPEC's Goal says the walk runs there. The Core task names no control and no place.
- Why: the plan's `start` is a path on the base URL, and Storybook has no `/`.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)

## A18
- Choice: Noticed, not done. `lib/puck/config.tsx` still lists Quote's attribution and role as plain text fields; making them inline is the cms follow-up. `.atelier/conventions-injected` and `.atelier/fast-gate.tsc.out` are hook scratch files and stay out of the commit.
- Why: out of scope.
- Kind: unspecified
- Where: lib/puck/config.tsx
- Verdict: right (not marked at the wrap on 2026-12-11, so it counts as right)
