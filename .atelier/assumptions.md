# Assumptions

## A1
- Choice: the eyebrow is a `div.case-eyebrow` with three `span`s and two aria-hidden middot spans, not a `p`.
- Why: `.case-header p` rules (Archivo, reading max-width) would otherwise hit it. Spaces sit outside the hidden spans so a screen reader hears the values apart.
- Where: components/blocks/CaseStudyHeader.tsx

## A2
- Choice: `client` and `role` props typed `ReactNode` (were string), so the cms's inline-field nodes render inside the spans.
- Where: components/blocks/CaseStudyHeader.tsx

## A3
- Choice: full bleed is `width: 100vw` with `margin-inline: calc(50% - 50vw)` on the cover, plus `body:has(.case-study) { overflow-x: clip }` so a scrollbar's width never makes a horizontal scroll.
- Why: the header is centered in the window (symmetric gutters). `clip` makes no scroll container, so nothing else changes.
- Where: app/globals.css

## A4
- Choice: eyebrow and metric label sizes use the existing `--mono-size`; the summary keeps `--type-reading` (not the artboard's 24px); metric values use `--type-index` as criterion 7 says, not the artboard's 72px.
- Where: app/globals.css

## A5
- Choice (revise pass): header spacing follows the artboard, as a top margin on each part and no flex gap, so an absent summary or metrics leaves no gap. Eyebrow to headline clamp(14px, 1.4vw, 18px), headline to summary clamp(18px, 2.2vw, 28px), summary to cover clamp(32px, 4.4vw, 56px), cover to metrics clamp(28px, 3.1vw, 40px). With no summary the cover keeps its own 56px under the headline. Also: phone metric stack gap 1.375rem (22px from the artboard), 3-up column gap 1.5rem (24px), rule padding-top 1rem (16px).
- Where: app/globals.css

Revise pass 3: the summary is whatever follows the headline except the cover and metrics (`h1 + :not(img, dl)`), which takes the headline-to-summary margin, and its later nodes sit 1.25rem apart (the reading text's rhythm), so a multi-node summary and the editor canvas's Tiptap root both space correctly. Added the `multiSummary` fixture and the MultiParagraphSummary story (state `multi-paragraph-summary`).

## A6
- Choice: the metrics `dl` is the child of the header, and the 700px margin rule excludes it with `:not(img, dl)`, so it takes columns 1 to 12.
- Where: app/globals.css

## A7
- Choice: added `headerMetrics` fixture (Casetext's real three, the numbers the hand-off gave) to stories/fixtures.ts. The 60-character label case is `stress.label` on the first metric in LongestString.
- Where: stories/fixtures.ts

## A8
- Choice: stories keep their old export names where a story elsewhere points at them; WallSelection and Empty are replaced by OneMetric, NoMetrics, MissingOptionalFields, FourthDropped and EyebrowReading. Revise pass: PointerDot's `HoverOnTheHeaderWall` is now `HoverOnTheHeadline` (plain 4px Ink outline), BlockFrame's `OnHeaderWall` is `OnHeadline` with a `headline` prop, and the wall comments in EditPage are reworded.
- Where: stories/CaseStudyHeader.stories.tsx, stories/PointerDot.stories.tsx

## A9
- Choice: `expectImagesOnSeams` no longer includes `.case-header > img` (the cover skips the seams check, nothing else). CaseStudyHeader stories do not call it, since the cover is their only image; they check the cover spans the window instead.
- Where: stories/measure.ts

## A10
- Choice: removed the `.case-header h1[data-edit-hover]` override, so the title takes the default dashed outline, 4px outside, in Ink.
- Where: app/globals.css, tests/site/pointer-dot.test.ts

## A11
- Choice: direction.md also lost "wall" wording in the palette, Anton, frame and motion lines, and the slab line's old "thickens into the header wall" clause. Revise pass: the seam motif (line 46) and the Never line on images off a seam now except the case study cover. PR 2's motion is described in the motion lines as approved but built later.
- Where: docs/direction.md

## Noticed, not done
- tests/site/tokens.test.ts:250 comment mentions "the header wall's" ::selection; left as it is (comment only, outside the finding's files).
- lib/puck/__tests__/adapter.test.ts:68-70 still asserts the old `<dd>` markup (cms lane, owed).
- lib/puck/config.tsx does not pass `metrics` yet: the cms half.
