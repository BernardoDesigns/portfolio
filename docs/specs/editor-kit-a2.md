# SPEC: The editor kit, PR A2: FloatingBar (S9)

## Goal

Bernardo edits a case study on the page itself, with one floating bar that changes with what is selected. S9 ships the presentational kit in `components/editor/` in four PRs. This one, the second, ships the bar with its four modes, with a story for every state. The page menu the bar opens ships next, in A3.

Core task: Put this case study live.
Core task done when: "Live"

The walk runs on a FloatingBar story that holds local state: it opens on "Unpublished changes", and a publish shows "Publishing", then "Live". The same story carries a mode switch, which stands in for selecting a block until PR B's whole-page story exists.

The four specs: `docs/specs/editor-kit-a1.md` (key helpers and SignInDialog), `docs/specs/editor-kit-a2.md` (this one), `docs/specs/editor-kit-a3.md` (PageMenu) and `docs/specs/editor-kit-b.md` (BlockFrame, AddBlockLine, BlockPicker, SettingsPopover). The criteria were agreed once as one list of 47 and keep their numbers and wording in all four files, so the numbers here have gaps.

This PR was first specced with the page menu in it. After the second Builder pass it counted 412 source lines, past the 400 cap, and the owner split the menu out to A3: criteria 22, 23 and 24 moved there unchanged.

Source of truth: `docs/direction.md` for every value, and the sketches `2-page-bar.png`, `3-text-format.png`, `4-image-tools.png` and `6-page-menu.png` in `~/LocalDev/plans/portfolio-editor-sketches/` for layout and behavior only. Where the two disagree the direction wins: no shadow on the bar, no third grey. Yellow notes in the sketches are commentary, not UI.

Agreed on the first Builder pass, on the owner's yes:

- The bar takes one `onAction(action)` callback with a string union.
- The parent holds the page menu's open state and passes `PageMenu` in as a child of the bar. In this PR the bar takes that child and a story passes a plain stand-in; the real menu is A3's.
- The italic mark is a slanted I glyph in `components/icons.tsx`, on the 24px grid with a 1.5px stroke, labelled "Italic". It is not an upright letter.
- The focus ring on a bar control is drawn in `--ground` inside the control, and the story focus-ring helper takes a token parameter.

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

FloatingBar

- [ ] 8. The bar is fixed, top center, an Ink fill with Poured grey type and a 1px outline in the opposite token, traded in dark. It reads over the header wall in both themes.
- [ ] 9. Page mode shows, in order: phone, tablet, desktop preview, undo, redo, Page, the save status, Publish. The current preview is pressed.
- [ ] 10. The save status is one of "Saved · draft", "Saving", "Unpublished changes", "Live", or "Not saved" with the error icon and a "Try again" button. announced: the new status, politely. focus: stays.
- [ ] 11. Publish is the only control with a full traded fill. It reads "Publishing" and is disabled while waiting, and is disabled on "Live". A disabled Publish drops its fill and shows its label at 40 percent inside a 1px outline.
- [ ] 12. Undo and redo are disabled when their prop says there is nothing to undo or redo. Disabled is the same type at 40 percent opacity with `aria-disabled`.
- [ ] 13. Text mode shows only the marks passed in, from H2, H3, B, I, Link, List, Quote, Clear, then Done. A heading block's story passes no List and none shows.
- [ ] 14. A mark that is on shows pressed: a 1px Poured grey outline and `aria-pressed="true"`.
- [ ] 15. Image mode shows: Replace image, Alt text, Caption, Inline, Wide, Full, move up, move down, Duplicate, Delete, Done. The size button matching the `size` prop is pressed; when the prop is empty (a custom span) none is. The size buttons are presets and the corner points are the fine control; the kit only reports values.
- [ ] 16. Block mode shows: Settings, move up, move down, Duplicate, Delete, Done.
- [ ] 17. Move up is disabled on the first block and move down on the last, by props.
- [ ] 18. Changing the `mode` prop changes the one bar in place: one bar element is in the DOM before, during and after. Its width moves over 320ms on the site curve, and with no transition under reduced motion. announced: "Page tools", "Text tools", "Image tools" or "Block tools", politely. focus: stays where it was.
- [ ] 19. Tab moves through the bar's controls in visual order. With focus in the bar and nothing open, Esc fires `onDone` in text, image and block modes and `onExit` in page mode. The kit itself discards nothing.
- [ ] 20. Under 768px the bar spans the viewport width less the page margin, its controls scroll sideways inside it, and Done (or, in page mode, the save status with its Try again button and Publish) stays pinned at the right end. Nothing is drawn under the pinned part.
- [ ] 21. With the 71-character title and the longest labels, no label wraps at 375, 768 or 1280, and none is cut off at 768 or 1280. At 375 no label is covered by a pinned control: the pinned labels are whole, and the rest are reached by scrolling the bar.
- [ ] 58. With `canPublish` false, Publish shows the disabled look of criterion 11, carries `aria-disabled`, keeps focus and does not fire.
- [ ] 59. In image and block modes, any of Replace image, Alt text, Caption, Settings, Inline, Wide and Full named in a `disabled` prop shows as criterion 12 does (label at 40 percent, `aria-disabled`), stays a Tab stop and fires nothing. A disabled size button that matches `size` still shows pressed.

Stories, docs and checks

- [ ] 42. Every piece has a story for every state under States to cover, each in both themes, with 375, 768 and 1280 covered, a long-label stress story, the bar over the header wall, and a block selected on the header wall.
- [ ] 45. `docs/direction.md` gains an "Editor chrome" section, its palette lines trade the panel, divider and save-bar places for the bar, its outline and the frame, and the four editor references are marked "superseded by S9".
- [ ] 47. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.

Criteria 9, 11, 20 and 21 were reworded on the owner's yes after the Critic's first pass and the Builder's second: Page sits before the save status at every width, so the status can be pinned with Publish under 768px and Tab order still matches the screen; a label may be past the bar's edge at 375 but never under a pinned control; and a disabled Publish is an outline, not a faded fill.

Criteria 58 and 59 were added on the owner's yes on 2026-12-11, after the cms window mounted the kit on /edit. The props are `canPublish?: boolean` and `disabled?: BarAction[]`. They are built on the branch `feat/editor-kit-asks`, in the build session opened on `docs/specs/editor-kit-a3.md`.

Criterion 42 is read for this PR's piece, the bar. The block selected on the header wall lands with B. Criteria 6 and 7 are read here for the bar's side of them: the bar ships no opened layer of its own, and when its parent says one is open, Esc in the bar asks the parent to close that layer and does not fire `onExit` or `onDone`. Criterion 21's 71-character title shows only in A3's delete question, so here it is read for the longest labels. Criterion 45 is written whole in this PR, the menu's and the frame's places included, so the direction is edited once.

## States to cover

- default
- hover
- focus
- active
- disabled
- error
- waiting
- page mode
- text mode
- text mode heading block
- image mode
- block mode
- image mode disabled
- block mode disabled
- saved draft
- saving
- unpublished changes
- live
- not saved
- bar over the header wall
- longest string

## Data to cover

- Longest realistic string: the widest page bar, the "Not saved" status with its "Try again" button beside Publish, and the widest bar of all, image mode with its eleven labels
- Fixture source: `stories/fixtures.ts` over `lib/content/schema.ts`, a stand-in on the owner's say-so until the C10 import

## Motion to cover

- bar-morph | state: text mode | starts: click on the Text mode switch | not filmable: the render harness films no Storybook target

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- PageMenu, the arrow-key helper and the delete question (PR A3)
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

- `docs/direction.md`, for the Editor chrome section, the palette places and the reference notes (criterion 45)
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
- G11 Motion | exception: tokens, reduced-motion, layout-shift and load-budget are not checked for bar-morph, because the render harness films no Storybook target; a story play function checks the 320ms duration and one bar element, and the film is owed on /edit

G9: about 275 source lines (275 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. The count is from the second Builder pass: FloatingBar 235 and the bar's glyphs 36, the slanted italic glyph included. The spec files live in the specs PR and do not count here.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and checks the bar morph between the four modes, and a keyboard pass through the bar. It needs nothing new.
- The Vercel preview from the PR: the public pages are unchanged. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- The Core task line and its done-when were written by the spec session when the one spec became three, from the agreed status words, and are not confirmed. Owner: Bernardo.
- Real longest values against the stand-ins: checked at the C10 import. Owner: Bernardo.
