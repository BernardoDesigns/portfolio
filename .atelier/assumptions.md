# Assumptions

## A1
- Choice: `--color-signal: #ff2e88` is declared once, in `@theme`, and no theme block (`:root`, the dark media query, both `data-theme` overrides) sets it. That is how it is "the same in both themes and both overrides". The test asserts one declaration and none in a theme block.
- Why: a second declaration per theme could drift; inheritance from `:root` cannot.
- Kind: unspecified
- Where: app/globals.css, tests/site/signal-color.test.ts
- Verdict:

## A2
- Choice: When `publishing` is true and status is `error`, the chip keeps the Ink error glyph and no dot (criterion 6 says dashed "whatever the status" and also "Not saved keeps the glyph and no dot"). Error wins, so the failure is never hidden.
- Why: the two lines collide only in a state the cms does not send; hiding "Not saved" is the worse miss.
- Kind: unspecified
- Where: components/editor/PointerMenu.tsx (StatusChip)
- Verdict:

## A3
- Choice: Dot shapes are CSS borders on one span selected by `data-shape` (`solid`, `ring`, `dashed`, `live`); the dashed ring is `border-style: dashed` at 2px, no SVG.
- Why: smallest change, keeps currentColor; reads dashed at 10px in the shots (checked at 375 @2x).
- Kind: unspecified
- Where: app/globals.css, components/editor/PointerMenu.tsx (`dotShape`)
- Verdict:

## A4
- Choice: Publish's focus ring is `--color-ink` in both themes (was `--fg`, which is Poured grey in dark and would sit on pink at low contrast). Hover, held and hover+focus rules are untouched.
- Why: criterion 4 asks for an Ink ring on the pink.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A5
- Choice: Stories read the pink through a new `tokenColor` helper in stories/focus-ring.ts (a probe element), not a typed rgb value, because the literal-color scan rejects `rgb(`. `expectFocusRing` now also accepts `--color-ink`. Existing PublishFocus play updated to the Ink ring.
- Why: keep the no-literal-colors test green.
- Kind: unspecified
- Where: stories/focus-ring.ts, stories/EditorLook.stories.tsx, stories/PointerMenu.stories.tsx
- Verdict:

## A6
- Choice: New files and exports (G1 exception): tests/site/signal-color.test.ts; stories ChipSaving, ChipPublishing, ChipLive, PublishReady, PublishPublishing, PublishDisabled, PublishHover; `tokenColor` export; Demo story props `publishing` and `canPublish`; `dotShape` (module-private) in PointerMenu.tsx. No new component.
- Why: criterion 9 and the G1 exception listing every new file and export.
- Kind: unspecified
- Where: as listed
- Verdict:

## A7
- Choice: tests/site/tokens.test.ts expected-hex sets now include `#ff2e88` (Tailwind emits all theme variables, so the built-output scan sees the token too), and the literal-color skip pattern lets the `--color-signal:` line through.
- Why: the token is a third declared color by the owner's ruling.
- Kind: unspecified
- Where: tests/site/tokens.test.ts
- Verdict:

## A8
- Choice: Noticed, not done: `lib/edit/__tests__/load.test.ts` "lists each study once..." fails on the full `npm test` (order and year of sample studies differ, content-dependent). Untouched by this branch (cms lane).
- Why: out of lane and not asked.
- Kind: unspecified
- Where: lib/edit/__tests__/load.test.ts
- Verdict:

## A9
- Choice: Noticed, not done: docs/direction.md line on Publish still describes an underscore under the label on hover, while the CSS trades fills on hover. Left as is.
- Why: not asked for.
- Kind: unspecified
- Where: docs/direction.md (Editor chrome, Publish line)
- Verdict:

## A10
- Choice: The saved and unpublished states are the same solid dot by the SPEC, so their shots are pixel-identical at 375; the harness warns once. Not a setup failure.
- Why: criterion 6.
- Kind: unspecified
- Where: .atelier/renders/status-signal-color/
- Verdict:
