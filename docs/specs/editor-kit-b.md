# SPEC: The editor kit, PR B: BlockFrame, AddBlockLine, BlockPicker and SettingsPopover (S9)

## Goal

Bernardo edits a case study on the page itself, with one floating bar that changes with what is selected. S9 ships the presentational kit in `components/editor/` in four PRs. This one, the fourth, ships the selected block's frame with its resize points and drag handle, the add line and block picker, and the settings popover, with a story for every state and one whole page in edit mode.

Core task: Make the first captioned image span the full width, then say you are finished with it.
Core task done when: "Unpublished changes"

The walk runs on the "whole page in edit mode" story, which holds local state.

The four specs: `docs/specs/editor-kit-a1.md` (key helpers and SignInDialog), `docs/specs/editor-kit-a2.md` (FloatingBar), `docs/specs/editor-kit-a3.md` (PageMenu) and `docs/specs/editor-kit-b.md` (this one). The criteria were agreed once as one list of 47 and keep their numbers and wording in all four files, so the numbers here have gaps.

This PR builds on A1, A2 and A3. It targets main once they are merged, and until then it stacks on the last of them that is not.

Source of truth: `docs/direction.md` for every value, and the sketches `4-image-tools.png` and `5-add-block-settings.png` in `~/LocalDev/plans/portfolio-editor-sketches/` for layout and behavior only. Where the two disagree the direction wins: no third grey, no Archivo in chrome. Yellow notes in the sketches are commentary, not UI.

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

AddBlockLine and BlockPicker

- [ ] 29. A seam line with a "+" button shows between two blocks on pointer hover of the seam and on keyboard focus of the button, with no fade and no travel. It takes no layout space, so blocks do not shift when it shows.
- [ ] 30. A "drop target" prop shows the line alone, with no "+".
- [ ] 31. Pressing "+" opens the picker under it: a filter field over a list of the block types passed in. announced: "Add block". focus: lands on the filter field.
- [ ] 32. Typing narrows the list to names containing the typed text, case ignored. Up and Down move the highlighted row while focus stays in the field. Enter fires `onPick` with that type.
- [ ] 33. With no match the list reads "No block called "<typed>"" and Enter does nothing. The filter text clears on close.

SettingsPopover

- [ ] 34. The popover is anchored under the bar, has a mono title passed in (as in "Video block · Settings"), and renders its children. It holds no state of its own. announced: its title. focus: lands on the first focusable child.
- [ ] 35. Stories show it with a Vimeo link field and a loop checkbox, with slug and hidden fields, with an alt text field, and with a link field.

BlockFrame

- [ ] 36. A selected block shows a 2px outline, a drag handle on its left edge, and four corner points. The outline, handle and points use `--fg` with a 1px `--ground` line outside them, so the frame reads on both grounds, a block selected on the Ink header wall included. The outline and points sit outside the block's box and never cover its content.
- [ ] 37. Dragging a left point moves the start, a right point the end. The outline steps from seam to seam with no travel, and never goes under 2 columns or past the grid. On every step `onResize` fires with `{ start, span }` in columns. Every snapped edge lands on a seam.
- [ ] 38. With a point focused, Left and Right move that edge one column. announced: "Columns 3 to 10 of 12" (with the real numbers). focus: stays on the point.
- [ ] 39. Only width and position change. The frame sets no height, and an image inside keeps its ratio.
- [ ] 40. On the handle, Up and Down fire `onMove("up" | "down")`. A pointer drag fires `onDragStart`, `onDrag` with the vertical distance in px, and `onDragEnd`. The pointer shows grab at rest and grabbing while held.
- [ ] 41. Under 768px the block is full width and the points and the handle are not rendered.
- [ ] 52. A block's frame is a Tab stop. Enter or Space selects the block. announced: the block's name and "selected". focus: stays on the frame. Esc deselects it. announced: nothing. focus: returns to the frame.
- [ ] 53. With the settings popover open, Esc closes the popover first, wherever focus sits. announced: nothing. focus: returns to the Settings button. Esc runs Done only when no layer is open. The bar knows the popover as a layer the same way it knows the page menu.

Stories, docs and checks

- [ ] 42. Every piece has a story for every state under States to cover, each in both themes, with 375, 768 and 1280 covered, a long-label stress story, the bar over the header wall, and a block selected on the header wall.
- [ ] 43. A "whole page in edit mode" story renders the CaseStudy fixture with the kit over it and local state: selecting a block changes the bar's mode, and a change sets the status to "Unpublished changes".
- [ ] 44. In that story the article's layout is the public one: every block's box is the same with the kit mounted as without it, 0px difference, measured by a play function.
- [ ] 47. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.

Criterion 42 is read for this PR's pieces. The bar over the header wall landed with A2.

Criteria 52 and 53 were added after the first Builder pass on the owner's say-so. The first walk could not select a block without a workaround, so selecting a block by keyboard is part of the Core task. They are new numbers after the agreed list, and live only in this file.

## States to cover

- default
- hover
- focus
- active
- disabled
- empty
- settings popover open
- add line
- picker open
- picker filtered
- block selected
- block resizing
- drop target
- stacked under 768
- block selected on the header wall
- longest string
- one item
- many items
- whole page in edit mode

## Data to cover

- Longest realistic string: the case study title, 71 characters, the S5 stand-in ("Redesigning the end-to-end onboarding experience for enterprise clinics"), on the header wall of the whole-page story with a block selected
- Counts: 0, 1 and many in the block picker. 0 is the no-match line, 1 is one row left after typing, and many means the ten block types of the schema
- Fixture source: `stories/fixtures.ts` over `lib/content/schema.ts`, a stand-in on the owner's say-so until the C10 import

## Motion to cover

- resize-drag | state: block resizing | starts: drag the right corner point | not filmable: the render harness films no Storybook target
- resize-key | state: block resizing | starts: press ArrowLeft on the right corner point | not filmable: the render harness films no Storybook target

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Changes to SignInDialog, FloatingBar and PageMenu beyond what the whole-page story needs to mount them and what criteria 7 and 53 need from the bar, so it knows the settings popover and the block picker as layers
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

- `docs/direction.md`, its two palette lines only, where the pieces as built and the direction disagree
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
- G11 Motion | exception: tokens, reduced-motion, layout-shift and load-budget are not checked for resize-drag and resize-key, because the render harness films no Storybook target; a story play function checks that each step lands the outline on a seam with no transition, and the films are owed on /edit

G9: about 290 source lines (290 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. The estimate is BlockFrame 130, BlockPicker 80, SettingsPopover 40, AddBlockLine 25, glyphs 15. PR A came in 24 percent over its estimate, so this one is watched: past 350 the Builder stops and proposes a split with BlockFrame first. The spec files arrive through main and do not count here.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and checks the resize snap with the mouse and with the arrow keys, the drag handle, the picker's filter, and a keyboard pass through the whole-page story. It needs nothing new.
- The Vercel preview from the PR: the public pages are unchanged. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Real longest values against the stand-ins: checked at the C10 import. Owner: Bernardo.
- How `{ start, span }` is stored, and how the Inline, Wide and Full presets map to it. Owner: cms window.
