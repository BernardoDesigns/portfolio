# SPEC: Case study hero C2 (poster bleeds, one rule), PR 1 of 2: the layout

## Goal

The case study header is an Ink wall the full content width with the title set in it, then the client, role and year as three labelled columns, the summary and the cover on the seams. Bernardo picked hero C2 on Dec 13, 2026 (artboard 26, "C2 · Poster bleeds, one rule", on the editor sketches canvas): no wall. A mono eyebrow, "Client · Role · Year", sits above a headline set straight on the ground, then the summary, then the cover running past the margins to both window edges, then up to three metrics hanging under one 6px rule.

This is PR 1 of a split decided up front: the layout, the metrics and the dark theme. PR 2 (`docs/specs/case-study-hero-motion.md`, written after this one merges) builds the row-to-headline motion from artboard 25. The motion is a cross-route View Transition the Storybook harness cannot film, so it goes on its own.

Core task: none, visual-only

Proof: the render shots under `.atelier/renders/case-study-hero-c2/` show the header with 0, 1 and 3 metrics and the longest title, light and dark, at 375, 768 and 1280, with `overflowX` 0 in every shot; `npm test` passes, including `tests/site/` checks on the header's markup and rules; the story plays are recorded in `.atelier/plays.txt`.

Source of truth: `docs/direction.md` for every value, as amended by this build, and artboard 26 at https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk for the arrangement.

Servers: the parent session starts its own Storybook from this worktree in the background on 6008 only while taking proof shots, and stops it after by its own task id (Bernardo's ruling, Dec 13). The Builder does not start one.

## User and core tension

A hiring manager opening one of Bernardo's case studies, on a phone or a laptop, in either theme. The tension: the headline and the cover have to land like a poster, while the page keeps its two colors, its seams and its restraint, so the only new moves are size, one bleed and one rule.

Promises:

- an eyebrow with the project's company, year and my role above a headline that is just sitting on the background, not in a box with a different fill
- a poster image, and underneath it the metrics, with one single top border that spans across all three
- on mobile just one top border with the metrics stacked, no dividers between them

## Acceptance criteria

- [ ] 1. `CaseStudyHeader` renders, in this order: the eyebrow, the title as the page's one `h1`, the summary, the cover, and the metrics when there are any. The Ink wall is gone: no fill behind the title, and the `h1::selection` reversal goes with it, so selected title text looks as it does in the rest of the page.
- [ ] 2. The eyebrow is one line of JetBrains Mono at the mono size, uppercase, letter-spaced 0.06em, reading `Client · Role · Year` with the three values in their own elements and the two middots hidden from assistive tech, so a screen reader hears the three values in order. It keeps the props `client`, `role` and `year`, and renders `client` and `role` as children, so the cms's inline fields still render inside them. It wraps whole words onto a second line when it does not fit.
- [ ] 3. The headline is Anton, uppercase, in the type color straight on the ground, at a new token `--type-headline: clamp(64px, 11.7vw, 150px)` (about 150px at 1280, 64px at 375) on `--leading-statement`. From 700px it sits on columns 2 to 9 like the reading text, and under 700px it spans the content width. A word longer than the line breaks anywhere rather than overflowing.
- [ ] 4. The cover runs to both window edges at every width (full bleed), keeps its own aspect ratio, and adds no horizontal scroll at 375, 768 or 1280 (`overflowX` 0 in the manifest). It is the one image on the case study that leaves the seams, on purpose, and `docs/direction.md` says so.
- [ ] 5. `CaseStudyHeader` takes an optional prop `metrics?: { value: string; label: string }[]`. With none or an empty list nothing is drawn: no rule, no list, no gap. With 1 to 3, it draws a `dl` with a `div` per pair, the label as `dt` and the value as `dd`, value shown first. Only the first 3 render.
- [ ] 6. The metrics hang under ONE 6px rule in the type color (`--fg`, the slab) across the full content width, columns 1 to 12. From 768px the items sit 3 up in equal thirds, with no rule or divider of their own. Under 768px the same single rule sits on top and the items stack with plain space between them, no dividers.
- [ ] 7. A metric's value is Anton at `--type-index` on `--leading-row`, uppercase; its label is JetBrains Mono at the mono size, uppercase, letter-spaced 0.04em, under the value.
- [ ] 8. Everything in the header draws with `--ground` and `--fg`, so the dark theme trades it with no extra rule. No new color.
- [ ] 9. The edit canvas's hover outline on the title (`[data-edit-canvas] .case-header h1[data-edit-hover]`) is drawn the way the other editable elements draw theirs, in the type color, since there is no Ink wall under it. `docs/direction.md`'s editor lines stop describing an Ink header wall.
- [ ] 10. `docs/direction.md`: the header and columns lines describe the eyebrow, the headline on columns 2 to 9, the full-bleed cover and the metrics rule; the type section names `--type-headline` and where it goes; the slab line names the metrics rule; the motion lines describe the approved PR 2 motion (the row rises and grows into the headline while its Ink fill drains to the ground, then the eyebrow, summary, cover and metrics pour in, 320ms on the pour curve, nothing moves under reduced motion), and a line says it is built in PR 2.
- [ ] 11. Stories under Blocks/CaseStudyHeader: the header with 0, 1 and 3 metrics, and with the longest title and role, each in light and dark at 375, 768 and 1280. Plays check that the title has no fill, the rule draws only with metrics, there is one rule (no item has a border), and the cover's box spans the window. The seams check skips the cover only.
- [ ] 12. `typecheck`, `lint` and `test` pass. No change in `lib/`, `content/` or `app/(site)/work/`.

## States to cover

- many items
- one item
- empty
- missing optional fields
- longest string
- dark
- phone width

## Data to cover

- Longest realistic string: the title, `longestTitle` in `stories/fixtures.ts`, 71 characters, with the longest role there, 43 characters; and a metric label of 60 characters (`stress.label`).
- Missing optional fields: `metrics` absent and the summary empty (`emptyDoc`), the `missing optional fields` state: no rule, no summary, no gap left for either.
- Counts: 0 is `empty`, 1 is `one item`, many is 3 (Casetext's real three, from artboard 26: 3.18x, 90K+, $650M), and a 4th item is dropped.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

Today's header is the `Blocks/CaseStudyHeader` Default story on origin/main (the Ink wall). The reference is artboard 26 on https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk (1280 at 62 percent, and 390), with Casetext's real copy.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The row-to-headline motion: PR 2
- The cms half: the schema field for metrics and in-place editing of values and labels. The coordinator carries this branch onto the cms branch to add it.
- The Metrics content block (`components/blocks/Metrics.tsx`) and its look
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, `app/(site)/work/`, and everything under `tests/` except `tests/site/`
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/`
- `app/edit/`

In scope outside the usual site files, on the owner's yes:

- `docs/direction.md`, the lines named in criteria 4, 9 and 10
- `docs/atelier-status.md`, updated at wrap

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new file and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G10 Taste

G9: about 60 source lines (60 x 1.0); the rest is CSS, stories, tests and the direction file, which do not count. Stop and ask past 350.

Riskiest slice: criterion 4. Why riskiest: a full-bleed image inside a centered, padded grid column has to reach both window edges without adding a horizontal scroll, at every width and on the edit canvas.

The factor 1.0 is this project's own, from S3.

Hand checks:

- Storybook: Bernardo opens Blocks/CaseStudyHeader with 3 metrics, light and dark, at 375 and 1280, and sees the headline on the ground, the bleed and the one rule.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None. PR 1 has no motion; the row-to-headline motion is PR 2. The motion is PR 2; the cms half of the metrics is the coordinator's.
