# Assumptions

## A1
- Choice: The dot's 1px Poured grey edge is a `border` on a border-box 32px dot, not an `outline`.
- Why: An outline would draw outside and make the dot 34px, and it would add a second outline rule to the kit test's allow-list.
- Kind: unspecified
- Where: app/globals.css (.pointer-dot)
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A2
- Choice: tests/site/editor-kit.test.ts got three one-token edits, not two: the shadow allow-list entry, the `own` outline allow-list entry, and the same selector added to the exclusion in the line that demands every other outline be `solid var(--ground)`.
- Why: The dashed hover outline cannot pass that line otherwise, and the SPEC allows no other change to the file. Flagged for the owner.
- Kind: unspecified
- Where: tests/site/editor-kit.test.ts
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A3
- Choice: The hover outline is one rule that reads `--hover-edge` and `--hover-inset`; the header wall rule only sets those two custom properties (Poured grey, offset -1px, the line's own width, so it is the wall's outermost pixel inside it). Off the wall the offset is 4px outside. The wall rule keys on the `h1` itself carrying data-edit-hover.
- Why: One outline rule means one allow-list entry. An outline outside the wall would be Poured grey on Poured grey, so on the wall it sits inside; at 375 the title is flush to the wall's edge, so a deeper inset ran through the letters (Critic finding 1). 4px of air off the wall follows the sketch (finding 2).
- Kind: unspecified
- Where: app/globals.css
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A4
- Choice: New classes and custom properties, listed for G1: `.pointer-dot`, `--hover-edge`, `--hover-inset`, `PencilGlyph` in components/icons.tsx. z-index 100 on the dot, above the bar's 50.
- Why: The SPEC's G1 exception asks for every new class and token to be listed.
- Kind: invented-component
- Where: app/globals.css, components/icons.tsx, components/editor/PointerDot.tsx
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A5
- Choice: The pour starts timing at the first frame after the first point, not at the point's own time, and a point that arrives while the loop runs only moves the target.
- Why: It avoids a jump on the first frame and keeps one loop per move.
- Kind: unspecified
- Where: components/editor/PointerDot.tsx
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A6
- Choice: pointFromEvent adds the iframe's border (clientLeft, clientTop) to its box offset.
- Why: Content starts inside the frame's border, so the box offset alone is off by the border width.
- Kind: unspecified
- Where: components/editor/PointerDot.tsx
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A7
- Choice: No motion baseline was made, and the render harness does not film Storybook targets ("motion mode does not support Storybook targets yet"), so the follow transition has no frame strip.
- Why: The story did not exist before this build, and the manifest marks all four motion checks not-checked for it.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A8
- Choice: Story play functions were run by the render harness, which fails a shot when a play function throws. There is no test-storybook script.
- Why: See .atelier/plays.txt.
- Kind: unspecified
- Where: .atelier/plays.txt
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A9
- Choice: The Default story follows the real pointer (so the motion plan can target state default), starting from a fixed point at x 240 so it shows at 375px wide. The Hover stories set `parameters.harness.hover: false` at meta level because state names with "hover" otherwise make the harness hover the first control.
- Why: Needed for the render plan.
- Kind: unspecified
- Where: stories/PointerDot.stories.tsx
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A10
- Choice: Palette lines in docs/direction.md: Ink gets the dot's fill and the dashed hover outline off the wall; Poured grey gets the dot's outline and the dashed hover outline on the wall. The pencil glyph is not added, since "type and icons that sit on an Ink fill" already covers it.
- Why: The SPEC's owner-approved scope for those lines.
- Kind: unspecified
- Where: docs/direction.md
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)

## A11
- Choice: Noticed and not done: the kit's other cursor rules (grab, pointer) on the canvas are overridden by `cursor: none` where they are not in the four exceptions; the `.editor-pick` focus buttons are in the canvas and get no cursor either.
- Why: That is what "the dot replaces the cursor" asks; logged for the cms wiring to check.
- Kind: unspecified
- Where: app/globals.css
- Verdict: no token, counts as right (the wrap ran straight through on the owner's word, so he has not ruled on it yet)
