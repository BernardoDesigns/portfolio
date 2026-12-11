# SPEC: The editor kit, PR A1: key helpers and SignInDialog (S9)

## Goal

Bernardo edits a case study on the page itself, with one floating bar that changes with what is selected. S9 ships the presentational kit in `components/editor/` in three PRs. This one, the first, ships the shared key helpers and the sign-in dialog that opens over the live page, with a story for every state.

Core task: Try to start editing with the password "wrong", then read what it tells you.
Core task done when: "That password is wrong."

The walk runs on a SignInDialog story that holds local state: a submit shows the waiting state, then the error line.

The three specs: `docs/specs/editor-kit-a1.md` (this one), `docs/specs/editor-kit-a2.md` (FloatingBar and PageMenu), `docs/specs/editor-kit-b.md` (BlockFrame, AddBlockLine, BlockPicker, SettingsPopover). The criteria were agreed once as one list of 47 and keep their numbers and wording in all three files, so the numbers here have gaps.

Source of truth: `docs/direction.md` for every value, and the sketch `~/LocalDev/plans/portfolio-editor-sketches/1-sign-in.png` for layout and behavior only. Where the two disagree the direction wins: no Anton or Archivo in chrome. Yellow notes in the sketch are commentary, not UI.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the tools must be at hand without becoming a second interface on top of the work. The page wins over the chrome.

Promises:

- The page is the editor. In edit mode the page keeps the public layout; nothing docks, and nothing pushes or covers content except the one bar, the add line between blocks, the selected block's frame, and whatever those opened.
- One floating bar at a time, never a second bubble.
- Nothing is destroyed without asking in words, and Esc never throws away page edits.

Two more the owner named are held by criteria, since the block takes three: everything the pointer can do, the keyboard can do (criteria 4, 19, 23, 32, 38, 40), and errors are words plus an icon, never color alone (criteria 10, 27).

## Acceptance criteria

Kit rules

- [ ] 1. Every piece lives in `components/editor/`, takes props and fires callbacks. No file there imports from `@puckeditor/*`, `lib/` or `app/`, and a test in `tests/site/` checks it.
- [ ] 2. Every color in the new styles is `--fg` or `--ground` (or the seam token). No shadow, blur, glow or gradient.
- [ ] 3. Every word of chrome is JetBrains Mono, 12 to 16px, weight 400 or 700.
- [ ] 4. Every control has a hit area of at least 44 by 44px and shows the global 2px focus outline on keyboard focus.
- [ ] 5. No dialog, menu, picker or popover renders through a portal. Sign-in is a native `<dialog>`; the rest render inline, anchored to their opener.
- [ ] 7. Esc closes the top layer only. announced: nothing. focus: returns to the control that opened it.
- [ ] 60. When a layer closes, focus returns to its opener only if focus was inside the layer or nowhere. If focus already sits on another control, it stays there, except on a close by Esc, which returns focus to the opener as criteria 7 and 53 say. A test covers each case.

SignInDialog

- [ ] 25. The dialog shows "Edit mode", the text "⌘ ⇧ E", a "Password" field, "Start editing", and the line "You stay on this case study. Esc closes this and nothing changes." announced: "Edit mode". focus: lands on the password field.
- [ ] 26. Submitting fires `onSubmit` with the password. While `waiting`, the button reads "Checking…" and is disabled, and the field is read-only.
- [ ] 27. With an `error` string, the line shows under the field beside the error icon, tied to the field with `aria-describedby` and `aria-invalid`. announced: the error line, assertively. focus: returns to the password field.
- [ ] 28. Esc or a press on the backdrop fires `onClose`. The typed password is discarded silently, on purpose.

Stories, docs and checks

- [ ] 42. Every piece has a story for every state under States to cover, each in both themes, with 375, 768 and 1280 covered, a long-label stress story, the bar over the header wall, and a block selected on the header wall.
- [ ] 46. `docs/atelier-status.md` moves its Next line on and records the split.
- [ ] 47. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.
- [ ] 48. `docs/direction.md`'s Ink line gains three places: the sign-in dialog's backdrop veil at 40 percent opacity, the sign-in button's fill at rest, and a disabled or waiting editor control at 40 percent opacity.

Criterion 60 was added on the owner's yes on 2026-12-11, after the cms window mounted the kit on /edit. It is built on the branch `feat/editor-kit-asks`, in the build session opened on `docs/specs/editor-kit-a3.md`.

Criterion 42 is read for this PR's pieces: the dialog. The bar and the block stories land with A2 and B.

Criterion 48 was added on the owner's yes after the first Critic pass: the veil, the button filled at rest and the waiting button at 40 percent stay as built, and the direction lists them.

The helpers in this PR are the Esc helper and the return-focus helper, which criterion 7 needs. The arrow-key helper ships with A2, where its criterion (23) lives.

This PR stacks on `docs/editor-kit-specs`, the branch that holds the three spec files, so its size is counted against that branch.

## States to cover

- default
- hover
- focus
- disabled
- error
- waiting
- sign-in wrong password

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- FloatingBar and PageMenu (PR A2), and BlockFrame, AddBlockLine, BlockPicker and SettingsPopover (PR B)
- The ⌘⇧E listener and any global key listener
- Mounting the kit on /edit, and hiding Puck's panels
- Saving a block's width, and how `{ start, span }` is stored
- Real upload, and checking the password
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

- `docs/atelier-status.md`, for the Next line and the split (criterion 46)
- `docs/direction.md`, for the three Ink places (criterion 48)

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new component, class and glyph is listed in the assumptions log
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

G9: about 110 source lines (110 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. The count is from the first Builder pass: helpers about 18 without the arrow-key helper, SignInDialog 83, its glyph 8.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and does a keyboard pass through the dialog: Tab order, Esc, the waiting state and the wrong-password line. It needs nothing new.
- The Vercel preview from the PR: the public pages are unchanged. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- The Core task line and its done-when were written by the spec session when the one spec became three, from the agreed story copy "That password is wrong.", and are not confirmed. Owner: Bernardo.
