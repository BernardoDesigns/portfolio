# Assumptions

## A1
- Choice: The 80-character line wins over the seam columns for text. Archivo measured 85 characters a line at 1280px in the 7-column reading column, so paragraphs, lists, blockquotes, the header summary and a Quote's text also stop at 30 type sizes (about 75 characters). Images keep the seam columns, so the inline image stays on seams while text may end off a seam. This is the "the 80 wins" case in criterion 6.
- Why: Criterion 6 says the 80 wins if the two disagree. Measured in the browser at 375, 768 and 1280; 1920 is not a harness width, so it is by arithmetic only (cap holds there).
- Kind: unspecified
- Where: app/globals.css (`.rich-text > :is(p, ul, ol, blockquote)`, `.quote blockquote p`)
- Verdict: right

## A2
- Choice: SlabHeading gains `variant?: "section"` (system change, C71). Opt-in, picks class `slab-heading-section`, which sets `--slab-heading-size: var(--type-section)`. Default render is unchanged and tested; has its own story (SectionVariant) and test.
- Why: Criterion 14; the `size` prop writes an inline style, which the cms tests forbid.
- Kind: unspecified
- Where: components/SlabHeading.tsx, stories/SlabHeading.stories.tsx, tests/site/blocks.test.ts
- Verdict: right

## A3
- Choice: New classes (G1 list): case-study, section-heading, slab-heading-section, rich-text, block-image, block-image-{inline,wide,full}, gallery, gallery-{2,3,4}, quote, metrics, divider, divider-{sm,md,lg}, spacer, spacer-{sm,md,lg}, case-header. New tokens: --type-section, --type-reading, --type-quote. Plain CSS in app/globals.css, no new component.
- Why: Criteria 13 to 34 ask for class-picked sizes and no style attributes.
- Kind: unspecified
- Where: app/globals.css, components/blocks/*.tsx
- Verdict: right

## A4
- Choice: Stack and frame styles hang off `.case-study article` and the `case-study` class on the layout's `<main>`, because the `<article>` is rendered by the cms root in lib/puck/config.tsx (cms lane, not edited).
- Why: Lane rule; no class can be put on the article.
- Kind: unspecified
- Where: app/globals.css, app/(site)/work/[slug]/layout.tsx
- Verdict: right

## A5
- Choice: Quote and RichText blockquote start on the second seam with `padding-left: calc(100% / 12)` and not a margin, so no block sets an outer side margin (criterion 4). Divider room is a negative `margin-block` (size minus the block gap) so it replaces the gap.
- Why: Criteria 4, 25 and 29.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A6
- Choice: Gallery cells take half the gap off inner sides with padding, so cells in a row have unequal widths (outer ones are wider by half a gap). Revise pass 2: the last image of a short last row, and a lone image, also drop their right padding, so any edge without a gap beside it sits on a seam. The story play function now measures this, including a one-image gallery and a partial last row.
- Why: Only geometry that puts every gap centered on a seam with outer edges on seams (criterion 22); the Critic's finding 1.
- Kind: unspecified
- Where: app/globals.css (`.gallery li`)
- Verdict: right

## A7
- Choice: Ordered list numbers are the bare counter in JetBrains Mono, with no period, so "10" fits the 1.5em indent. Revise pass 2: the number is 16px (the direction's mono limit, not max(0.9em, 16px)), with the item's own line height and a small top offset so it sits on the text's baseline. h2 and h3 inside text are no longer capped to the reading column: their slabs run the full content width like a section title's. Square marker is a 0.5em box from `::before` with empty content.
- Why: Criterion 9 and 10; a period would crowd two-digit numbers. Critic findings 2 and 3.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

Revise pass 3 corrects A7: the list number no longer uses a tuned `top` offset. An ordered-list item is a two-column grid (1.5em, then the text) with `align-items: baseline`, so the mono number and the Archivo text share a first baseline from the fonts themselves (checked in the sm and lg shots). Also in pass 3 (criteria 45 to 47): every slab heading, `.slab-heading` and h2/h3 in text, is line height 0.9 (`--leading-statement`) with the mast left at 0.82; the Tokens story's heading size and the S4 and token tests follow; the direction gained the inline-code clause and the 0.9 line; a `WallSelection` story checks the header wall's selection colors in both themes through the render harness.

## A8
- Choice: Metric value sits above its label by `order: -1` on the `dd`, so the DOM stays label then value (cms markup), the screen shows value then label. Metric row gap is 2rem; header details gap is 1.5rem; reading-text paragraph gap 1.25rem. Header wall padding copies the index row (0.25rem top, 0.5rem bottom, none at the sides).
- Why: Criteria 28, 31 and 37; values for gaps not given.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A9
- Choice: Fixtures: the long paragraph is the sample's own sentence repeated five times, and the full rich text doc (marks, h2 to h4, both lists, blockquote) is built in stories/fixtures.ts. A link in it points at example.com. Story states map to stories: default, hover, focus, empty to Blocks/RichText; image sizes to Blocks/Image; gallery columns, one item, many items to Blocks/Gallery; full case study and longest string to Blocks/CaseStudy; missing optional fields to Blocks/Quote.
- Why: Data to cover names stress values but no long paragraph, and the 80-character check needs one.
- Kind: unspecified
- Where: stories/fixtures.ts, .atelier/render-plan.json
- Verdict: right

## A10
- Choice: Story plays set every image to eager and wait for decode before measuring, so full-page shots show images below the fold.
- Why: Blocks load lazily and the harness shot showed blank gallery cells.
- Kind: unspecified
- Where: stories/measure.ts
- Verdict: right

## A11
- Choice: The layout types `children` by hand, not with `LayoutProps<"/work/[slug]">`.
- Why: The fast gate runs tsc without route types, and the generated helper failed there. Same shape.
- Kind: unspecified
- Where: app/(site)/work/[slug]/layout.tsx
- Verdict: right

## A12
- Choice: Done in revise pass 2: `.case-header h1::selection` trades the colors back (ground fill, foreground type). The token test "is not hidden by any box that paints the ground itself" in tests/site/tokens.test.ts now removes `::selection` rules before counting `background: var(--ground)`, since selected text is not a box. It still guards that only one box (the html ground) paints the ground, and the per-file check is unchanged.
- Why: Critic finding 7.
- Kind: unspecified
- Where: app/globals.css (`.case-header h1`), tests/site/tokens.test.ts
- Verdict: right

## A13
- Choice: Axe reports `page-has-heading-one` (moderate) on 76 single-block story shots that have no h1. No serious or critical. Not changed, since a block alone has no page title.
- Why: G5 bar is serious or critical.
- Kind: unspecified
- Where: .atelier/renders/blocks-1/axe.json
- Verdict: right

## A14
- Choice: Process slip: one `sed -i` on stories/CaseStudy.stories.tsx (renaming the Image import to `ImageBlock` to clear a jsx-a11y warning) was run through Bash instead of Edit. The result is the same as an Edit would give.
- Why: Honest record.
- Kind: unspecified
- Where: stories/CaseStudy.stories.tsx
- Verdict: right

## A15
- Choice: Frames: criterion text asks for a "frame" in the promises (Poured grey and Ink around screenshots), but no criterion asks for one, so images get no border or frame.
- Why: Nothing beside the SPEC's criteria.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right
