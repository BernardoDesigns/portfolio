# SPEC: The index rows in edit mode, the kit half

## Goal

The kit gets the edit states of the index row, so Bernardo can reorder, hide and start case studies from the list itself. The cms mounts them on /edit now and on home after S8. The public `IndexRow` is not edited: the edit row wraps it.

Core task: Hide the second study, then move it to the top.

The walk runs on a list story that holds local state. No done-when line: the moves are said in a status line for screen readers, so a story play carries the proof.

Bernardo approved the behavior below on Dec 12. What this file adds to it is marked "(added)" and logged in the assumptions log.

Source of truth: `docs/direction.md` for every value. Where this ticket draws a color in a new place, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, arranging his own case studies. The tension: the list has to stay the list the reader sees, with the same slabs and titles, while carrying controls that change it, and a study he has hidden must never pass for a live one.

Promises:

- Reorder and hide are one gesture each.
- A hidden study always reads as hidden.
- Cancel moves nothing.

## Acceptance criteria

- [ ] 1. A row in edit mode shows the study as the public index row does (number, title, year, the slab above it), plus a grip on its left and an eye on its right. `components/IndexRow.tsx` is not edited.
- [ ] 2. Hidden: a hidden study's row shows at reduced strength with the eye closed. The approved wording is "half strength"; it is drawn at 50 percent. The year misses 4.5:1 at that strength, and Bernardo accepted it on Dec 13, 2026: "the index rows in edit mode look great, I think we can go to 50% for hidden rows, it will still be readable" (see `docs/specs/hidden-row-50.md`). The eye toggles: one press calls `onHide(id, hidden)` with the new value, once. No confirm. The eye is a button whose name says what a press does, "Hide <title>" or "Show <title>", with `aria-pressed`. announced: the button's new name and state. focus: stays on the eye.
- [ ] 3. The title is a link: a press opens that study's editor, at the `href` passed in. A hidden study's title is still a link.
- [ ] 4. Grip by pointer: dragging a row by its grip reorders it, reported as `onMove(from, to)` once on release, with both as places counted from 0. A release on the row's own place reports nothing. While held, the row wears the carried look from BlockFrame (ground token fill, the editor's one shadow, `grabbing` cursor), at once and with no transition.
- [ ] 5. Grip by keyboard: with the grip focused, Up and Down move the row one place, one `onMove(from, to)` per press. Nothing is reported at the top going up or at the bottom going down. announced: "Moved to 2 of 7". focus: stays on the grip, which follows its row.
- [ ] 6. Cancel: Esc, a `pointercancel` or a lost capture while the grip is held puts the row back, and `onMove` is not called. focus: stays on the grip.
- [ ] 7. The new row: the last row is dashed and says "+ New case study". Tab reaches it. Enter or a press opens it into an inline title field in the row. focus: lands in the field.
- [ ] 8. Creating: Enter with a title calls `onCreate(title)` once, with the title trimmed. With an empty or blank title the row stays open and says "Give it a title", and `onCreate` is not called. announced: "Give it a title". focus: stays in the field.
- [ ] 9. Esc in the field closes the row and returns focus to it. What was typed is discarded, with no warning.
- [ ] 9a. Cancel (added Dec 14, 2026, Bernardo's ask): a Cancel button sits beside the open field and does what Esc does. Nothing is made before Enter, so it only closes the row. It is gone while a study is being made.
- [ ] 9b. The pointer (added Dec 14, 2026, Bernardo's ask): in edit mode the edit dot makes way for the normal hand over the grip, the eye, the new row and Sign out. The dot is for what a click would edit.
- [ ] 10. Pending: while the parent passes `pending`, the row stays open, the field is read-only, a second Enter does nothing, and the row says "Creating" with the title. announced: "Creating <title>". focus: stays in the field.
- [ ] 11. Error: when the parent passes `error`, the row stays open with the typed title kept, the field is editable again, and the error shows under the field in words, with no color beyond Ink and Poured grey. announced: the error text. focus: stays in the field.
- [ ] 12. The list wrapper holds the rows and the new row in one list, numbers the rows by place, and says moves in a status line that mounts empty: "Moved to 2 of 7".
- [ ] 13. One study only: its grip shows and its Up and Down report nothing. No studies: the list shows the new row alone (added).
- [ ] 14. At 375 the grip and the eye stay reachable: each has a hit area of at least 44 by 44 pixels, neither is covered by the title, and the row does not scroll sideways.
- [ ] 15. Chrome follows `docs/direction.md`: JetBrains Mono for the chrome (the new row's words, the field, the messages), Ink and Poured grey only, no red or green, 2px corners on the field, and no motion that starts on its own. The study's own number, title and year keep the public row's type.
- [ ] 16. `docs/direction.md` names what is new, in this PR: the hidden row's reduced strength, the dashed new row, the title field's outline, and the row carried by its grip in the shadow lines.
- [ ] 17. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- hover
- focus
- hidden row
- row carried
- new row closed
- new row open
- new row empty-title message
- new row pending
- new row error
- one study only
- no studies
- many rows
- longest string

## Data to cover

- Longest realistic string: the study's title. The longest in the fixtures is `longestTitle` in `stories/fixtures.ts`, 71 characters; the longest in `content/case-studies/` today is 44. It wraps in the row and never pushes the eye out of reach.
- The list can hold no studies, one, or many. Many is 8 rows, on the owner's word.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

none, first build. The public row's stories are the reference for the study's own type and slab (`stories/IndexRow.stories.tsx`, `stories/WorkList.stories.tsx`).

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- `components/IndexRow.tsx`: not edited
- Saving anything: the kit reports `onMove`, `onHide` and `onCreate` and holds no study data of its own
- The Page menu, and editing the home sentence or the reel
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. What the cms window has to pass is listed in the PR body under "For the cms window".
- `feat/drag-beside-kit`: not touched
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

- `docs/direction.md`, its palette lines, shadow lines and editor chrome section
- `docs/atelier-status.md`, updated at wrap

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class and token is listed in the assumptions log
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

G9: about 220 source lines (220 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and drags a row by its grip, hides one, and starts a new study with an empty title and then a real one. It needs nothing new.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Added to the approved behavior, for Bernardo's ruling in the PR: the "no studies" state, `onHide` and `onMove` carrying an id and places counted from 0, the eye's names "Hide <title>" and "Show <title>", the pending wording "Creating", and Esc discarding a typed title with no warning. Owner: Bernardo.
