# SPEC: The index rows make room during a drag

## Goal

When Bernardo drags an index row by its grip in edit mode, the other rows stay still until he lets go, so nothing shows that the reorder will work or where the row will land. He ruled on Dec 13, in his words: "we should add the pre shift showing the user that the drag is going to take the place of where the one that had just shifted was sitting" and "I want the shift to be animated not a jump". This ticket makes the rows slide aside while a row is held, so the gap is always where a release lands it. It also takes two minor findings from PR 104: a hidden study is said as hidden to a screen reader, and the open title field gets a visible label.

Core task: Drag the fourth study to the top of the list.

The walk runs on the IndexEditList Default story, which holds local state. No done-when line: the landing is shown by the gap, and a story play carries the proof.

Source of truth: `docs/direction.md` for every value. The direction names the new motion in this PR.

Servers: the Builder never starts Storybook or any other server. A Storybook from this worktree may be answering on localhost:6007; check its process's working directory is this worktree before rendering. If nothing answers, hand the owner the command.

## User and core tension

Bernardo, arranging his own case studies. The tension: the list has to show where a held row will land while it is still moving, without the page shuffling under him or the drag feeling slower than it did.

Promises:

- The gap always shows where a release lands.
- Cancel moves nothing.
- Rows glide, never jump, unless Reduce motion is on.

## Acceptance criteria

- [ ] 1. While a row is held by its grip, the row's landing place is worked out as the pointer moves, by the same rule a release uses today (the number of other rows whose middle is above the pointer). Every row between the held row's own place and that landing place slides one place toward the held row's own place, so an empty slot the held row's height sits at the landing place. Rows outside that range stay where they are.
- [ ] 2. The sliding rows move by `transform` only, over 320ms on cubic-bezier(0.7, 0, 0.2, 1), and a change of landing place mid-slide retargets from where each row is. The held row follows the pointer with no transition, as today, and keeps the carried look (ground fill, the editor's one shadow, `grabbing` cursor).
- [ ] 3. Release: `onMove(from, to)` is reported once with the landing place, as today, and the held row glides from where it was let go into its slot over 320ms on the same curve. The rows that made room do not move again on the reorder. A release on the row's own place reports nothing and the row glides back.
- [ ] 4. Cancel: Esc, a `pointercancel` or a lost capture while held slides every row back to its place over 320ms on the same curve, and `onMove` is not called. focus: stays on the grip.
- [ ] 5. Under prefers-reduced-motion nothing glides: the rows step to their places at once, during the drag, on release and on cancel. The held row still follows the pointer.
- [ ] 6. Keys are unchanged: Up and Down on the grip move the row one place, one `onMove(from, to)` per press, with no slide. announced: "Moved to 2 of 7", as today.
- [ ] 7. A hidden study is said as hidden to a screen reader: the row holds the word "Hidden" in a visually hidden element after the study, so reading the row says it. The eye's name, "Show <title>", and `aria-pressed` stay as they are.
- [ ] 8. The open title field has a visible label, "Case study title", in JetBrains Mono at the chrome size, above the field inside the new row. The field's accessible name stays "Case study title", from that label.
- [ ] 9. The props contract does not change: `rows`, `onMove`, `onHide`, `onCreate`, `pending` and `error`, with the same meaning. The cms mount in `lib/edit/index-editor.tsx` needs no edit.
- [ ] 10. `docs/direction.md` names the new motion: rows making room for a held index row over 320ms on the curve, the held row gliding into its slot on release, everything gliding back on a cancel, and all of it stepping at once under prefers-reduced-motion. Its Motion stack line names script setting the rows' transforms during a drag. The Editor chrome line for the index row names the visible title label.
- [ ] 11. `typecheck`, `lint` and `test` pass. A story play holds a row over the third row's middle and checks the rows between have moved and the rest have not, then cancels and checks nothing was reported.

## States to cover

- default
- row carried
- rows making room
- hidden row
- new row open
- reduced motion
- phone width
- longest string

## Data to cover

- Many rows: 8, so a drag from the bottom to the top passes six rows.
- Longest realistic string: `longestTitle` in `stories/fixtures.ts`, 71 characters, which makes a taller row; the slot is the held row's own height.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

- make-room | state: rows making room | starts: drag the grip of the fourth row | not filmable: the harness motion mode does not support Storybook targets yet
- settle | state: default | starts: drag the grip of the fourth row to the top | not filmable: the harness motion mode does not support Storybook targets yet
- glide-back | state: default | starts: press Escape on the held grip | not filmable: the harness motion mode does not support Storybook targets yet

## Visual baseline

The index edit rows render shots from PR 104 and PR 107, under `.atelier/archive/` and `.atelier/renders/hidden-row-50/`.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- `components/IndexRow.tsx`: not edited
- PR 104's minors (b) nothing says the grip takes Up and Down, (c) a stale error on reopening the new row, and (e) the grip's dots faint beside the eye: left for the polish wave
- Keyboard moves sliding: keys stay as they are
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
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

- `docs/direction.md`, its motion lines, Motion stack line and the index row line under Editor chrome
- `docs/atelier-status.md`, updated at wrap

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
- G10 Taste
- G11 Motion | exception: the three transitions run in Storybook, which the motion audit cannot film yet; a play checks the slide and the hand check below covers the feel, with Reduce motion on too

G9: about 70 source lines (70 x 1.0). Stop and ask past 350.

Riskiest slice: the release. Why riskiest: the parent reorders `rows` on `onMove`, so the rows that made room must land in their new DOM places with no second jump while the held row glides into its slot.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo drags the bottom row to the top and back down slowly, lets go, then drags again and presses Esc, in light and dark, and once with Reduce motion on: the rows make room as he goes, the row settles into the gap, and a cancel slides everything home.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
