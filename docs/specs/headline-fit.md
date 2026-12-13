# SPEC: The case study headline fits its longest word

## Goal

The case study headline is Anton capitals at `--type-headline` (150px at 1280, 64px at 375) with `overflow-wrap: anywhere`, so a long word breaks mid-word: "FIELD NOTES FOR RESEARCHERS" sets as "RESEARCHER / S" at 1280. Bernardo picked the fix on a card on Dec 13, 2026, "Shrink to fit the longest word": the headline steps its size down just enough that its longest word fits the text columns, so words never split, and short titles stay at full size.

The fit is worked out ahead of paint for a title that is a string: a server-side measure of its longest word, in ems of Anton capitals, from an advance table taken once from the shipped `app/fonts/Anton-Latin.woff2`, set on the `h1` as a CSS custom property, and the CSS takes the smaller of `--type-headline` and the `h1`'s own width over that measure. The public page gets no new script. On the editor canvas the title is an inline field, not a string, so a small client helper measures the `h1`'s own text the same way, and again whenever its text changes while someone types.

Core task: none, visual-only

Proof: the story Blocks/CaseStudyHeader/Fit renders the short title, "Field notes for researchers" and a 20-letter word at 375, 768 and 1280 in light and dark, with a play that checks every word of the `h1` sits on one line inside the `h1`'s box and that the short title keeps `--type-headline`; a second story, Blocks/CaseStudyHeader/FitWhileTyping, types a 20-letter word into an editable headline and checks the same; `npx vitest run tests/site` passes with checks on the measure and the CSS; the plays are recorded in `.atelier/plays.txt`.

Servers: the parent session starts its own Storybook from this worktree in the background on 6008 only while taking proof shots, and stops it after by its own task id. The Builder does not start one.

## User and core tension

A hiring manager opening a case study, on a phone or a laptop, in either theme, and Bernardo typing a title in place on /edit. The tension: the headline's size is the page's voice and should stay as large as it can, but a word split in two reads as a typo in the one line that has to be right.

Promises:

- words never split
- short titles stay at full 150px
- the headline steps its size down just enough that its longest word fits the text columns

## Acceptance criteria

- [ ] 1. One module, `components/headline-fit.ts`, exports `longestWordEm(title: string): number`, the width in ems of the title's widest unbreakable run in Anton capitals: runs are split at spaces and after hyphens, letters are uppercased first, and each character's advance comes from a table in the module taken from `app/fonts/Anton-Latin.woff2` (units per em and advance widths), with one stated fallback advance for a character the table lacks. The table's source and how it was taken are written in a comment at its top.
- [ ] 2. `CaseStudyHeader` sets `--headline-fit` on its `h1` (an inline style, the value from criterion 1 with a stated safety margin for kerning and rounding) when the title is a string. Server-rendered, so the first paint already has its final size and nothing jumps.
- [ ] 3. In `app/globals.css`, the case study `h1`'s font size is the smaller of `var(--type-headline)` and the `h1`'s own content width divided by `var(--headline-fit)`, worked out in CSS (container query units on an element whose width is the `h1`'s). With no `--headline-fit` set it is `var(--type-headline)`, as today.
- [ ] 4. The case study `h1` sets `overflow-wrap: normal` and `hyphens: manual`, so the browser breaks lines only at spaces and after hyphens, never inside a word, and adds no hyphen of its own.
- [ ] 5. A title whose longest word fits at `--type-headline` keeps that size: "Atlas" and "Clinic scheduling" are 150px at 1280 and 64px at 375.
- [ ] 6. "Field notes for researchers" sets with RESEARCHERS whole on one line at 375, 768 and 1280, at the largest size that fits it, no more than 2px smaller than the size at which it would exactly fill the `h1`'s width.
- [ ] 7. A 20-letter word sets whole on one line inside the `h1`'s box at 375, 768 and 1280, with no horizontal overflow of the `h1` or the page.
- [ ] 8. On the editor canvas, where the title is not a string, a client helper exported from `components/headline-fit.ts` (or a small client component next to the header) measures the `h1`'s text content with the same table, sets `--headline-fit` on it, and sets it again whenever that text changes (a `MutationObserver` on the `h1`'s text), so the size holds while someone types. It is used only when the title is not a string, so the public page renders no client code for it.
- [ ] 9. Story Blocks/CaseStudyHeader/Fit as in the Proof, with a play that, for each word of the `h1` (by DOM range), checks it sits on one line and inside the `h1`'s right edge, and that the short title's computed font size equals `--type-headline`. Story Blocks/CaseStudyHeader/FitWhileTyping renders the header with an editable `h1` (a non-string title, contenteditable), types a 20-letter word, and checks the same. `tests/site` checks: `longestWordEm` on the three titles and on a hyphenated one ("end-to-end" measures its widest part), the fallback advance, and the CSS rules in criteria 3 and 4.
- [ ] 10. `docs/direction.md`: the headline's type line says it steps down only to fit its longest word, never breaks a word, and is otherwise `--type-headline`.
- [ ] 11. `typecheck`, `lint` and `tests/site` pass. No change in `lib/`, `content/`, `app/(site)/work/`, `app/edit/` or `app/(site)/page.tsx`.

## States to cover

- default
- long word
- longest string
- dark
- phone width
- tablet width
- editing

## Data to cover

Titles come from the content the owner types. A title is one string, not a list, so there are no counts.

- Fixture source: `stories/fixtures.ts` (the index titles and `longestTitle`)
- Longest realistic string: the 20-letter word the ticket names, set alone as a title, and the fixtures' longest title "Redesigning the end-to-end onboarding experience for enterprise clinics" (72 characters, widest run REDESIGNING)
- long word: "Field notes for researchers", the title that breaks today
- short: "Atlas" and "Clinic scheduling"
- Title presence: the title is required, so no missing-field case

## Motion to cover

none, no motion

## Visual baseline

Today at 1280 "Field notes for researchers" sets as "FIELD NOTES / FOR / RESEARCHER / S" (seen in the hero motion's frames, `.atelier/motion-frames/sheet-light-lg.png` from PR 120). The current header stories are Blocks/CaseStudyHeader.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The row-to-headline motion's `--case-grow` ratio: it assumes the headline is at `--type-headline`, so a shrunk headline grows from a slightly wrong size; that stays a minor already owed from PR 120
- The index row's title and every other Anton use (slab headings, metrics)
- Wiring on /edit beyond rendering the header: the helper runs from the component itself, so the cms lane has nothing to wire unless the canvas never renders the header's `h1`
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, `app/(site)/work/`, and everything under `tests/` except `tests/site/`
- `package.json` and the lockfile: no new dependency (the advance table is taken once with whatever reads the font file and pasted in, not read at runtime)

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/`
- `app/edit/`

In scope outside the usual site files:

- `docs/direction.md`, the line named in criterion 10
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
- G11 Motion

G9: about 90 source lines (90 x 1.0): the advance table about 30, the measure about 20, the client helper about 30, the header about 10. Stop and ask past 350.

Riskiest slice: criterion 3. Why riskiest: CSS has to divide a width by a unitless measure, which only works when some ancestor's width is the `h1`'s, so the container may need the header's columns or one wrapping element.

The factor 1.0 is this project's own, from S3.

Hand checks:

- Storybook: Bernardo opens Blocks/CaseStudyHeader/Fit at 1280 and 375 in light and dark, and types a long word into FitWhileTyping.
- On /edit once merged: type a long word into a case study title and watch it step down, not break.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- No floor size: a very long word at 375 can set the headline well under 64px (a 20-letter word lands near 30px). The ticket asks for "just enough" with no floor; if Bernardo wants one, words would have to break again below it. Owner: Bernardo.
