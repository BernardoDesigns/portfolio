# Assumptions

## A1
- Choice: New CSS for G1, all in app/globals.css beside `.block-image img`: `.block-image a` (display: block), `.block-image a:hover:not(:focus-visible)` (2px `--fg` outline, offset 0). A focused link therefore keeps the global ring and its 2px offset whatever the pointer does, with no second `:focus-visible` rule (tokens.test.ts demands exactly one). No new token, class name or component.
- Why: The anchor must be a block the size of the image for the ring to sit around the picture. The hover outline reuses `--rule-outline` and `--fg`, which trades in dark.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: app/globals.css

## A2
- Choice: `Image` widens its own props with `{ puck?: { isEditing?: boolean } }` and skips the anchor when `puck.isEditing` is true. Nothing in lib/ changed.
- Why: Puck passes `puck` to every render at runtime; `BlockProps<"Image">` does not carry it.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: components/blocks/Image.tsx

## A3
- Choice: A web address is `/^https?:/i`; anything else that has a link (path, `mailto:`) gets no target or rel. The component does not re-check `isSafeHref`: the schema already refuses unsafe links.
- Why: Criterion 2, and the cms contract says the schema owns the rule.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: components/blocks/Image.tsx

## A4
- Choice: Story fixtures: the linked stories use the site path `/work/elsewhere` (the same one the cms e2e uses) and the web-address story `https://example.com/`, set as args over `sampleImage`.
- Why: The SPEC names `sampleImage` as the source; the link is the only field it lacks.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: stories/Image.stories.tsx

## A5
- Choice: Hover and focus together is pixel-identical to focus alone in the render, as intended: the ring's 2px offset wins, so the hover outline is hidden behind the ring's position. Hover alone is flush at offset 0. The warning list in the render also names linked, linked web address and on the editor canvas as identical to default or linked, which is by design (an anchor adds no visual of its own at rest, and the canvas draws today's figure).
- Why: Criteria 5 and 6 ask for the two to read as different things; the offset is what differs.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: .atelier/renders/image-link-render/manifest.json

## A9
- Choice: With an empty alt the anchor gets `aria-label`: the caption, else "Open " plus the host (http/https), or the link as written for a site path (hash included), or the address without `mailto:` and any `?query`. With an alt there is no aria-label.
- Why: Criterion 1 as amended. The exact path form (as written, not just pathname) is my reading of "its path".
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: components/blocks/Image.tsx

## A6
- Choice: The SPEC's "default" state renders the existing `Inline` story (blocks-image--inline), as there is no story named Default. An extra "linked web address" story shows target and rel.
- Why: Existing Image stories are Inline, Wide and Full.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: .atelier/render-plan.json, stories/Image.stories.tsx

## A7
- Choice: docs/direction.md: the Ink palette line gets "a linked image's solid 2px hover outline, flush on its outer edge", appended after the dashed block hover outline. No other line touched.
- Why: Criterion 8.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: docs/direction.md

## A8
- Choice: Story plays were run by the render harness. See .atelier/plays.txt. No walk plan was written: the SPEC's Core task is "none, visual-only". No motion baseline: no motion.
- Why: There is no test-storybook script.
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
- Kind: unspecified
- Where: .atelier/plays.txt
