# SPEC: Case study hero motion, PR 2 of 2: the row drains into the headline

## Goal

PR 1 (hero C2, merged in PR 117) took the Ink wall out of the case study header: the headline now sits straight on the ground. The motion that brought a clicked index row up into the wall was never built, and with no wall it has nowhere to land. Bernardo approved the new motion on Dec 13, 2026 (artboard 25, "Motion: the row drains into the headline", on the editor sketches canvas): the clicked index row rises and grows into the headline while its Ink fill drains to the ground, then the eyebrow, summary, cover and metrics pour in, on the 320ms pour curve, and nothing moves under reduced motion.

It is built with React's `<ViewTransition>` and Next's Link `transitionTypes`, which need no config in the installed Next 16.5 (node_modules/next/dist/docs/app/guides/view-transitions.md). The index row and the header share one transition name, built from the study's title, and only a navigation that carries the type `case-open` animates, so no other navigation changes.

Core task: none, visual-only

Proof: a Storybook story, Motion/RowToHeadline, runs the real `IndexList` and `CaseStudyHeader` through the same transition inside one page (a click on a row starts a transition with the type `case-open` and swaps the list for that study's header); the render harness films it as `row-to-headline` in light and dark at 375 and 1280, with its reduced-motion run, and the frames show the row growing into the headline, the fill draining, then the rest pouring in; `npx vitest run tests/site` passes with checks on the transition names and the CSS; the plays are recorded in `.atelier/plays.txt`.

Source of truth: `docs/direction.md`'s motion lines (the case study line, the fallback line and the reduced-motion line), and artboard 25 at https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk for the four beats.

Servers: the parent session starts its own Storybook from this worktree in the background on 6008 only while taking proof shots, and stops it after by its own task id. The Builder does not start one.

## User and core tension

A hiring manager clicking a case study from the index, on a phone or a laptop, in either theme. The tension: the move has to say "this row is that study" in one gesture, the way the row's slab fill already says "this one", without slowing the open down or moving anything for someone who asked for no motion.

Promises:

- the row I click rises and grows into the headline while its black fill drains away to the background
- then the eyebrow, summary, cover and metrics pour in under it, on the same 320ms curve
- with reduced motion on nothing moves, the case study just opens with its header in place

## Acceptance criteria

- [ ] 1. One module, `components/case-transition.ts`, exports the transition type `CASE_OPEN = "case-open"` and `headlineName(title: string)`, which returns a valid CSS identifier, the same for the same title on the server and the client (`case-` and a short hash of the title), so a row and its study's headline pair up.
- [ ] 2. `IndexRow`'s link carries `transitionTypes={[CASE_OPEN]}`, and the row's title is wrapped in a `<ViewTransition>` named `headlineName(title)` that morphs only on `case-open` and does nothing on any other transition (`share` keyed by type with a `case-morph` class for `case-open`, `default: "none"`, and `default="none"` on the boundary). (Reworded on Dec 13, 2026, approved in the project thread: the whole row is a wide, short bar that cannot grow into a tall headline without stretching or ghosting, so the title is the named element.)
- [ ] 3. `CaseStudyHeader`'s `h1` is wrapped in the matching `<ViewTransition>`, the same name and the same props, when the title is a string. The header's markup and its CSS selectors are unchanged (a `ViewTransition` adds no element).
- [ ] 4. The header is wrapped in one `<ViewTransition>` that enters with the class `case-pour` on `case-open` only, and does nothing on any other transition; the headline, which has its own name, is not part of it, so what pours in is the eyebrow, the summary, the cover and the metrics. (Reworded on Dec 13, 2026, approved in the project thread: React skips the enter of a `ViewTransition` nested inside a host element that mounts with it, so one boundary per part never animates.)
- [ ] 5. In `app/globals.css`, the `.case-morph` transition runs over `var(--duration-pour)` on `var(--ease-pour)`, so the title grows from its row size into the headline, at in-between sizes on the way, while the row's Ink fill, the other rows and their slabs drain to the ground over the same pour. (Reworded on Dec 13, 2026, approved in the project thread, with criterion 2.)
- [ ] 6. `::view-transition-new(.case-pour)` pours in after the morph: opacity from 0 and a rise of 24px to its place, for `var(--duration-pour)` on `var(--ease-pour)`, delayed by `var(--duration-pour)`, filling backwards so nothing shows before its turn.
- [ ] 7. Under `prefers-reduced-motion: reduce` none of the case study's view transition pseudo-elements animate (duration and delay 0), so the case study opens with its header already in place and nothing moves into it.
- [ ] 8. While a transition runs, `::view-transition` takes no pointer events, so a click during it reaches the page.
- [ ] 9. Browser back and forward, and every navigation without the type, open the page with no motion at all, as today.
- [ ] 10. `docs/direction.md`: the case study motion line loses "This is built in PR 2 ... until then ..." and says how it is built (a shared transition name on the row and the headline, the type `case-open`); the fallback and reduced-motion lines stay true.
- [ ] 11. Story Motion/RowToHeadline as in the Proof, in light and dark at 375 and 1280, with a play that clicks the second row and checks the header for that study is shown with its headline text. `tests/site` checks: the helper's name is a valid identifier and stable, `IndexRow` and `CaseStudyHeader` use it with `CASE_OPEN`, and the CSS rules in criteria 5 to 8 are present.
- [ ] 12. `typecheck`, `lint` and `tests/site` pass. No change in `lib/`, `content/`, `app/(site)/work/` or `app/(site)/page.tsx`.

## States to cover

- default
- case open
- dark
- phone width
- reduced motion

## Data to cover

none, not data-driven

## Motion to cover

- row-to-headline | state: default | starts: click on the second index row

## Visual baseline

Today a click on a row opens the case study with no motion (the morph into the Ink wall was never built). The reference is artboard 25 on https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk, four beats: the row fills Ink, it rises and grows, the fill drains, the words land on the ground with the rest under them.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Using `IndexList` on the public `/work` page. `app/(site)/work/page.tsx` is the cms lane's and still lists bare links, so the motion plays on the public site once that page renders `IndexList`: owed to the cms lane, one swap.
- Directional slides between other routes, and the return from a case study to the index
- The header's layout (PR 1) and the block cleanup (Gallery, Metrics, Quote)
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

G9: about 50 source lines (50 x 1.0); the rest is CSS, stories, tests and the direction file, which do not count. Stop and ask past 350.

Riskiest slice: criterion 5. Why riskiest: the row is a wide, short Ink bar and the headline a narrow, tall block on the ground, so the crossfade of their snapshots inside one growing box has to read as one object draining, not two pictures swapping or a stretched one.

The factor 1.0 is this project's own, from S3.

Hand checks:

- Storybook: Bernardo opens Motion/RowToHeadline at 1280 in light and dark, clicks a row and watches it land, then once with reduced motion on.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions
