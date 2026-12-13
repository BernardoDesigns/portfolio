# SPEC: Drag beside, the kit half: both axes, a column step and the drop strip

## Goal

The kit gives the cms what it needs to carry a block anywhere on the grid: both axes from the handle, a column step from the handle's keys, and a strip that marks where the block will land. This is the site half of `docs/specs/drag-beside.md`, under "For the site window". The drop rules themselves are the cms lane's.

Core task: Move the text one column to the right.

The walk runs on a whole-page story in the cms markup, which holds local state and a stand-in for the cms: one press moves the block's start by 1 column, keeps its span, and does nothing at the grid's edge. No done-when line: the columns line is for screen readers only, so a story play carries the proof.

Stories show the strip at fixed boxes. No story runs the cms drop rules: a stand-in for them would be a second copy.

Source of truth: `docs/direction.md` for every value. Where this ticket draws a color in a new place, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, laying out a case study on /edit by mouse and by keyboard. The tension: a carried block has to show where it will land before he lets go, and the marks that show it must never read as something else or sit on a neighbour.

Promises:

- What the strip shows is what the drop does.
- Nothing ever overlaps.
- Cancel puts the block back: no write, no history step.

## Acceptance criteria

- [ ] 1. Both axes: while the handle is held, each move calls `onDrag(y, x)`, both in pixels from the press. A caller that takes one argument keeps working, and `lib/puck/frames.tsx` still typechecks unchanged.
- [ ] 2. Cancel: a `pointercancel`, a lost capture while held, or the handle going while held calls `onDrag(0, 0)` then `onDragEnd()`, once each and in that order. A normal release calls `onDragEnd()` alone.
- [ ] 3. Handle keys: on the handle, one press of ArrowLeft or ArrowRight calls `onShift("left" | "right")` once. Up and Down still call `onMove`. Nothing fires when `resizable` is false, when the canvas is stacked, or when `onShift` is not passed. The kit reports the direction only: the cms moves the start by 1 column, keeps the span, and does nothing at the grid's edge. announced: the columns line after the parent writes the step, for a block on 7 to 11 moved right, "Columns 8 to 12 of 12"; nothing when the block is already at the edge. focus: stays on the handle.
- [ ] 4. `DropStrip`: a kit element the parent places, `<DropStrip box={{ top, left, width, height }} label="Columns 7 to 12" />`. The box is in pixels from the drop zone's top left. It draws a dashed 1px outline in `var(--fg)` with a `var(--color-seam)` fill, so it trades in dark. It takes no pointer events and has no motion.
- [ ] 5. The strip's label shows inside the strip in the chrome mono, and is said once per change through a status line that mounts empty and fills a frame later. announced: the label, once per change. focus: stays where it is.
- [ ] 6. The strip never overlaps a block: its outline is drawn inside its own box, so a strip on columns 7 to 12 puts no pixel on column 6.
- [ ] 7. Hover outline in a pair: a block that is a placed drop zone child draws its dashed hover outline 1px inside its own edge, not 4px outside. A block with no placement keeps the 4px. No pixel of an unselected block's outline lies on its neighbour.
- [ ] 8. While a block is carried, no other block draws its hover outline, so the dashed Ink look only means "lands here" during a carry.
- [ ] 9. Carried look: unchanged from editor polish 2.
- [ ] 10. `docs/direction.md` names the strip's outline and fill in its Ink palette line and its editor chrome section, in this PR.
- [ ] 11. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- focus
- strip beside a block
- strip in its own row
- pair after the drop with one selected
- drag at the page floor
- hover in a pair
- longest string

## Data to cover

- Longest realistic string: the strip's label, "Columns 10 to 12 of 12" at most, in a 2-column strip.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

none, the kit's own stories are the reference (`stories/BlockFrame.stories.tsx`, `stories/CanvasGrid.stories.tsx`)

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The drop rules (`dropPlace`), the carried block's transform and the page scrolling when a carried block nears the window's top or bottom: cms work in `lib/puck/`. "Drag at the page floor" here is the strip at a fixed box at the floor.
- The selected frame in a pair: it stays as the editor canvas grid left it, with the handle outside the block's left edge. It is listed in the PR body under "Rulings needed".
- A handle under 768: there is none, so nothing is built. The cms side fixes that line in `docs/specs/drag-beside.md`.
- Two states are plays only, with no render: the strip at 375 (none is drawn) and a cancelled drag (it looks like default).
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. What the cms window has to do is listed in the PR body under "For the cms window": take `x` from `onDrag`'s second argument, pass `onShift`, and place `DropStrip` from `dropPlace`'s `strip`.
- `feat/editor-canvas-grid`: not touched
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

- `docs/direction.md`, its Ink palette line and its editor chrome section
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

G9: about 55 source lines (55 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and tries Left and Right on a handle, and looks at the strip beside a block in both themes. It needs nothing new.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

None.
