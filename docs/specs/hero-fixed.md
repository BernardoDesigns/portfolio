# SPEC: The case study hero has a fixed layout, and its contents are edited in place

## Goal

On /edit the case study header is one fixed block today: a click on it, or on the headline, brings the block tools (Settings, up, down, Duplicate, Delete), and the cover, alt text and hero numbers live in a "Case study · Settings" form. Bernardo's call on Dec 13, 2026: the hero's design and layout are fixed, and each piece of it is edited where it sits, like the rest of the page. The headline, the eyebrow and the numbers are typed in place with no buttons (his card answer, "Type in place, no buttons": Anton has one weight and no italic). The summary stays rich text as today. A click on the cover brings image tools: Replace image and Alt text. The header itself has no block menu. Page-level settings (slug, hidden, order, the work-page promise and hover line) stay under Page > Settings.

The work is split by lane. Site: the header's add-a-number slot and its style, the kit's fixed image tools, a direction line. Cms: the canvas wiring in `lib/puck/`, the settings form, the e2e.

Core task: Change the case study's cover image, then add a third number to the hero.

## User and core tension

Bernardo, editing a case study on /edit. The tension: the hero is the most designed part of the page, so it must not move, vanish or be duplicated, but every word and the image in it are his to change, and they should change the same way everything else on the page does.

Promises:

- think of the hero section as something who's design and layout is fixed, but you can edit the contents
- All of those elements should be selectable right on the page and work like the rest of the page.
- clicking on the hero image should bring up the replace image modal

## Acceptance criteria

Note, Dec 17, 2026: Bernardo renamed the control. Where items 2 and 9 say "Add a number", the button now reads "Add a highlight", its remove controls "Remove highlight N", and it says "Highlight N added" and "Highlight N removed".

Site lane:

- [ ] 1. `CaseStudyHeader` takes an optional `addMetric?: ReactNode`. When it is given and there are fewer than 3 metrics, it renders as the last cell of the metrics row, after the metrics; with 0 metrics the row and its rule render to hold it. With 3 metrics, or with no `addMetric`, the row renders exactly as today. The public page passes none, so its markup is unchanged (a `tests/site` check on the server render).
- [ ] 2. `app/globals.css` styles the slot's cell, `.case-add-metric`: the same width and top as a metric cell, a dashed 1px outline in the text colour of the theme (the editor's dashed outline), and the words "Add a number" in the mono face at `--mono-size`, uppercase, no hue. Its hover and focus states match the editor's other dashed targets.
- [ ] 3. The editor kit's element tools take `fixed?: boolean`. In image mode with `fixed`, the tools are Replace image and Alt text only: no Caption and no up, down, Duplicate or Delete. Story Editor/PointerMenu/CoverTools shows it in light and dark.
- [ ] 4. `docs/direction.md` gains one line: on /edit the case study header's layout is fixed and has no block tools; its headline, eyebrow and numbers are typed in place with no toolbar, its summary is rich text, and its cover takes Replace image and Alt text.

Cms lane:

- [ ] 5. A click on the header outside its fields and its cover selects nothing and shows no pointer menu. No Settings, up, down, Duplicate or Delete appears for the header in any state. The add line under the header stays.
- [ ] 6. A click on the headline, the client, the role, the year, or a number's value or label puts the caret there; typing changes it in place, and no pointer menu shows while it is typed in. The headline stays uppercase while typed in and saves the case as typed. The year takes digits: a value that is not a year from 1990 to 2100 is not saved, and the field shows the stored year again when it is left.
- [ ] 7. A click in the summary brings the text tools, as today.
- [ ] 8. A click on the cover selects it (the dashed outline) and brings the fixed image tools from criterion 3. Replace image opens the file chooser in the press itself and opens the "Cover" popover, where the chosen file uploads ("Uploading…", then the new image on the page) and becomes the study's cover. Alt text opens the same popover with focus in its Alt text field. announced: the popover's title, "Cover". focus: the popover's image field for Replace image, its Alt text field for Alt text; on close, back to the control that opened it.
- [ ] 9. With fewer than 3 numbers the canvas passes `addMetric`: a button reading "Add a number". A click, Enter or Space adds an empty number at the end and puts the caret in its value. announced: "Number <n> added". focus: the new number's value field. Each number has a small remove control, `<button type="button" aria-label="Remove number <n>">×</button>`, passed through `CaseStudyHeader`'s `removeMetric?: (index: number) => ReactNode` and shown at its cell's top right while the cell is hovered or holds focus (Bernardo, Dec 13, 2026: "a small remove control will work"). A press removes that number. announced: "Number <n> removed". focus: the next number's remove control, or the add slot when it was the last.
- [ ] 10. Page > Settings ("Settings (slug, hidden, order)" in the page menu) holds slug, hidden, order, the two promise parts and the hover line. Cover, alt text and hero numbers leave that form.
- [ ] 11. Each in-place change is one undo step: a cover replaced, an alt text changed, a number added, a number removed, a field typed in.
- [ ] 12. e2e covers criteria 5 to 11 on a draft study.

Both:

- [ ] 13. `typecheck`, `lint` and `tests/site` pass; the cms lane's tests and e2e pass.

## States to cover

- default
- hover
- focus
- cover selected
- typing
- uploading
- error
- empty
- one item
- many items
- longest string
- missing optional fields
- dark

## Data to cover

The header shows what the owner typed into the study's content.

- Fixture source: `content/case-studies/casetext-ai-research.json` and `stories/fixtures.ts` (`sampleHeader`, `headerMetrics`)
- Longest realistic string: the number label "More efficient research, a 213% productivity increase" (54 characters, `stories/fixtures.ts`)
- Missing optional fields: no numbers (the add slot alone, under the rule), and no alt text on the cover (the Alt text field empty)
- Counts: 0 numbers is `empty`, 1 is `one item`, 3 is `many items` (the most the schema allows, so no add slot)

## Motion to cover

none, no motion

## Visual baseline

Bernardo's screenshots of Dec 13, 2026 on the preview: the "Case study · Settings" form over the hero, and the block tools under a selected headline. The header stories are Blocks/CaseStudyHeader; the editor's are Editor/PointerMenu.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- A format toolbar for the headline: Bernardo's answer is type in place, no buttons
- Renaming the slug, which stays read-only
- The header's layout, type and the headline fit
- Blocks below the header and their tools
- Reordering numbers: a number is removed and added again

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/`

In scope outside the usual site files:

- `docs/direction.md`, the line in criterion 4
- `lib/puck/` and `app/edit/`, criteria 5 to 12, in the cms lane only

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new file and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: the site lane tests with Vitest under tests/site and story plays, the cms lane with its own tests and e2e
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G10 Taste
- G11 Motion

G9: about 210 source lines (210 x 1.0): site about 40 (header slot 15, kit fixed tools 25), cms about 170 (header selection and modes 50, cover popover and replace 50, add and remove a number 40, year field and settings form 30). Stop and ask past 350.

Split: PR 1 site lane, criteria 1 to 4; PR 2 cms lane, criteria 5 to 12, stacked on PR 1

Riskiest slice: criterion 8, the cover's Replace image. Why riskiest: the file chooser must open inside the press, and the cover lives on the study's root, not on a Puck block, so the image tools and popover need a subject that is not a block.

The factor 1.0 is this project's own, from S3.

Hand checks:

- On /edit once both PRs are merged: click the hero's background, the headline, the cover and the add slot, and replace the cover.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

None. Settled on Dec 13, 2026: a number is removed by a small remove control (Bernardo), and a typed year outside 1990 to 2100 goes back to the stored year with no message (the cms lane).
