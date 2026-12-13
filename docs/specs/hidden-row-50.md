# SPEC: A hidden study's index row at half strength

## Goal

In edit mode a hidden study's index row is drawn at 62 percent, which the index edit rows build chose over the approved "half strength" because 50 percent fails 4.5:1 on the 12px year. Bernardo checked the rows on Dec 13 and ruled, in his words: "the index rows in edit mode look great, I think we can go to 50% for hidden rows, it will still be readable". He accepts the contrast miss on the year. This ticket sets the row back to 50 percent and records the exception.

Core task: none, visual-only

Proof: `npm test` passes, including tests/site/index-edit-rows.test.ts for the 50 percent rule and the direction line, every IndexEditList story play passes in the static Storybook build, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/hidden-row-50/` show every state below.

Source of truth: `docs/direction.md` for every value. The direction line for the hidden row changes with the value in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, arranging his own case studies in edit mode. The tension: a hidden study must read as hidden at a glance, and it must stay readable enough to find and show again.

Promises:

- A hidden study reads as hidden at a glance.
- Its title and year stay readable.
- Nothing else in the row changes.

## Acceptance criteria

- [ ] 1. A hidden study's index row in edit mode is drawn at 50 percent opacity, in place of 62. The grip and the eye stay whole, as before.
- [ ] 2. `docs/direction.md` says the hidden row sits at 50 percent, in the Ink palette line and in the editor chrome line for the index row, and says it is Bernardo's accepted exception to the 4.5:1 floor for the year (ruled Dec 13, 2026).
- [ ] 3. `docs/specs/index-edit-rows.md` criterion 2 says 50 percent and records the ruling in place of the 62 percent reasoning, and its open question no longer lists the 62 percent call.
- [ ] 4. The stylesheet comment on the rule says 50 percent and the owner's exception, not "keeps 4.5:1".
- [ ] 5. The tests that asserted 62 assert 50: the opacity rule and the direction phrase in tests/site/index-edit-rows.test.ts.
- [ ] 6. `typecheck`, `lint` and `test` pass.

Approved by Bernardo in the project thread (Dec 13, 2026, 10:14 AM ET).

## States to cover

- default
- hidden row
- dark
- phone width

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

The index edit rows render shots from PR 104, in `.atelier/archive/` or the PR's evidence.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The landing marker during a row drag and the five minor findings from PR 104: not ruled yet
- Any other value in the index edit rows
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/edit/`
- `app/edit/`

In scope outside the usual site files, on the owner's yes:

- `docs/direction.md`, the hidden row's strength in the Ink line and the index row line under Editor chrome

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class, prop and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility | exception: the hidden row's year at 50 percent misses 4.5:1, accepted by Bernardo on Dec 13, 2026; the rest of the row is held to it
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed

G9: about 1 source line (1 x 1.0). Stop and ask past 350.

Riskiest slice: the contrast exception. Why riskiest: the accessibility check will flag the hidden row's year, and the exception must be named in G5 so it is not read as a regression.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` and looks at Editor / IndexEditList with a hidden row, in light and dark: the hidden row reads as hidden and its title and year are still readable.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
