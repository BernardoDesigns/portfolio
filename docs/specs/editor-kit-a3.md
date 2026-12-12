# SPEC: The editor kit, PR A3: PageMenu (S9)

## Goal

Bernardo edits a case study on the page itself, with one floating bar that changes with what is selected. S9 ships the presentational kit in `components/editor/` in four PRs. This one, the third, ships the page menu the bar's Page button opens, with its delete question and the arrow-key helper, and a story for every state.

Core task: Find where you would delete this case study, and read what it asks.
Core task done when: "This cannot be undone."

The owner confirmed the Core task line and its done-when as drafted. The walk runs on a story that holds local state: the bar in page mode, whose Page button opens the menu under it.

The four specs: `docs/specs/editor-kit-a1.md` (key helpers and SignInDialog), `docs/specs/editor-kit-a2.md` (FloatingBar), `docs/specs/editor-kit-a3.md` (this one) and `docs/specs/editor-kit-b.md` (BlockFrame, AddBlockLine, BlockPicker, SettingsPopover). The criteria were agreed once as one list of 47 and keep their numbers and wording in all four files, so the numbers here have gaps.

This PR was split out of A2 on the owner's yes, when A2 counted 412 source lines after its second Builder pass. Criteria 22, 23 and 24 moved here unchanged. The code exists, parked on the local branch `wip/editor-kit-a3`.

Source of truth: `docs/direction.md` for every value, and the sketch `6-page-menu.png` in `~/LocalDev/plans/portfolio-editor-sketches/` for layout and behavior only. Where the two disagree the direction wins: no shadow, no third grey. Yellow notes in the sketch are commentary, not UI.

Agreed on the first Builder pass of A2, on the owner's yes:

- The parent holds the page menu's open state and passes `PageMenu` in as a child of the bar.

Built in answer to the Critic's first pass on A2, and logged as assumptions for the wrap review:

- The menu is one Tab stop. Tab or Shift+Tab out of the open menu closes it, so nothing stays open behind the person.
- In the delete question, Tab and Shift+Tab cycle between "Keep it" and "Delete case study".
- The delete question has the menu items' side padding and a clear gap above its two buttons.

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
- [ ] 6. Only one opened layer exists at a time: opening the page menu, the settings popover or the block picker closes any other.
- [ ] 7. Esc closes the top layer only. announced: nothing. focus: returns to the control that opened it.

PageMenu

- [ ] 22. Pressing Page opens the menu under it: Preview, Duplicate case study, History, Settings (slug, hidden, order), a 1px divider, All case studies, Exit edit mode · Esc, a 1px divider, Discard draft…, Delete case study…. announced: "Page menu". focus: lands on the first item.
- [ ] 23. Up and Down move between items and wrap, Home and End jump to the ends, Enter or Space fires the item's callback.
- [ ] 24. Delete case study… swaps the menu in place to: "Delete "<title>"? This cannot be undone." with "Keep it" and "Delete case study". announced: the question. focus: lands on "Keep it". `onDelete` fires only from the second button. Esc or "Keep it" returns to the menu with focus on Delete case study….
- [ ] 49. The open menu is one Tab stop. Tab or Shift+Tab out of it closes it. announced: nothing. focus: moves on from Page.
- [ ] 50. In the delete question, Tab and Shift+Tab cycle between "Keep it" and "Delete case study" and never leave the question.
- [ ] 51. `docs/direction.md` names every place the menu and the delete question draw a color: fills, type, focus rings, outline and divider.
- [ ] 54. Preview fires `onAction("preview")`, as every other item fires its own.
- [ ] 55. Discard draft… swaps the menu in place to a question with "Keep it" and "Discard draft". announced: the question. focus: lands on "Keep it". `onDiscard` fires only from the second button. Esc or "Keep it" returns to the menu with focus on Discard draft…. Tab cycles between the two buttons, as in criterion 50.
- [ ] 56. With `canDiscard` false, Discard draft… is disabled and does not open the question.
- [ ] 57. Any item named in a `disabledItems` prop is disabled: `aria-disabled`, still reached by the arrow keys, and Enter, Space or a press fires nothing.

Stories, docs and checks

- [ ] 42. Every piece has a story for every state under States to cover, each in both themes, with 375, 768 and 1280 covered, a long-label stress story, the bar over the header wall, and a block selected on the header wall.
- [ ] 47. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.

Criteria 49, 50 and 51 were added at the A3 wrap review on the owner's yes, for three things already built that the Critic found no criterion for. They are new numbers after the agreed list, and live only in this file.

Criterion 22 was reworded and criteria 54 to 57 added on the owner's yes on 2026-12-11, after the cms window mounted the kit on /edit and found gaps. They are built on the branch `feat/editor-kit-asks`, in one build session opened on this file. The same session builds criteria 58 and 59 of `docs/specs/editor-kit-a2.md` (the bar's `canPublish` and `disabled` props) and criterion 60 of `docs/specs/editor-kit-a1.md` (the return of focus), and its critique traces them by number. Settled with the owner for that build:

- The discard question reads: `Discard the draft of "<title>"? Your unpublished changes will be lost.` It never says "This cannot be undone.", which is the delete question's sentence.
- A disabled menu item is its label at 40 percent with no outline, matching the bar's disabled undo and redo.
- The props are `onDiscard: () => void`, `canDiscard?: boolean` and `disabledItems?: PageMenuItem[]`, and `PageMenuItem` gains `"preview"`.
- The direction's palette lines change only if the new pieces draw a color in a place the lines do not name.

Criterion 42 is read for this PR's piece, the page menu. The bar over the header wall landed with A2, and the block selected on the header wall lands with B. Criterion 6 is met here for the page menu, the only opened layer this PR ships. The direction's words for the menu were written in A2 under criterion 45; this PR changes them only if the build and the direction disagree.

## States to cover

- default
- hover
- focus
- active
- page menu open
- delete confirm
- discard confirm
- item disabled
- longest string

## Data to cover

- Longest realistic string: the case study title, 71 characters, the S5 stand-in ("Redesigning the end-to-end onboarding experience for enterprise clinics"), shown in the delete confirm
- Fixture source: `stories/fixtures.ts` over `lib/content/schema.ts`, a stand-in on the owner's say-so until the C10 import

## Motion to cover

none, no motion

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- FloatingBar itself (PR A2), beyond what the menu needs from it and, on `feat/editor-kit-asks`, its `canPublish` and `disabled` props (A2 criteria 58 and 59)
- BlockFrame, AddBlockLine, BlockPicker and SettingsPopover (PR B), and the whole-page story
- The ⌘⇧E listener and any global key listener
- Mounting the kit on /edit, and hiding Puck's panels
- Saving a block's width, and how `{ start, span }` is stored
- Real upload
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

- `docs/direction.md`, only where the menu as built and the direction disagree
- `docs/atelier-status.md`, kept current at /wrap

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

G9: about 130 source lines (130 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. The count is from A2's second Builder pass: PageMenu 99 and the key helpers 27. The spec files live in the specs PR and do not count here.

On `feat/editor-kit-asks` the estimate is about 90 source lines (the menu about 50, the bar about 25, the focus helper about 10), plus the spec lines, which are amended in that same PR on the owner's say-so and do count there. Stop and ask past 350.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and makes a keyboard pass through the page menu and the delete question. It needs nothing new.
- The Vercel preview from the PR: the public pages are unchanged. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Real longest values against the stand-ins: checked at the C10 import. Owner: Bernardo.
