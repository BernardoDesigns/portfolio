# SPEC: Editor polish 2: the block frame's rough edges

## Goal

Six rough edges in the block frame get filed down: every resize point is reachable by Tab, the frame measures the canvas it lives in, a cancelled drag moves nothing, a carried block looks carried, same-type blocks are told apart by name, and the header gets a frame without controls that do nothing.

Core task: Move the divider down one place.
Core task done when: "Unpublished changes"

The walk runs on the "whole page in edit mode" story, which holds local state.

Three items of the ticket are already on main from polish 1 and are not built here: the "+" pointer look, the Divider's 44px band and the checkbox tick.

Source of truth: `docs/direction.md` for every value. Where this ticket draws a color or the shadow in a new place, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies, by mouse, by touch and by keyboard. The tension: the frame's controls have to be there for his hand, and never promise something they do not do. A point he cannot Tab to, a handle that drops a block he let go of by accident, and a header handle that does nothing all break that.

Promises:

- Cancel means nothing moves.
- A press on a point's centre or dot resizes.
- The handle must always be grabbable.

## Acceptance criteria

- [ ] 1. Four Tab stops: on a selected block, Tab from the handle lands on the four points in turn: top left, bottom left, top right, bottom right. Arrow keys on a bottom point move the same edge as the top point on its side. announced: "Resize left edge" or "Resize right edge", then the columns line after a step. focus: stays on the point.
- [ ] 2. Own canvas: `BlockFrame` reads the width and the scroll of its own document and window, never the host page's. In a 375px canvas inside a 1280px host it stacks, with no handle and no points. In a 1280px canvas it draws both.
- [ ] 3. Cancelled drag: a `pointercancel` on the handle calls `onDrag(0)` then `onDragEnd()`, once each and in that order. A `lostpointercapture` on the handle while it is held counts as a cancel too. A normal release calls `onDragEnd()` alone, as today, and the lost capture that follows a release does nothing, so `onDragEnd` never runs twice for one drag. Proven by a story play, not a render: a cancelled drag looks like default.
- [ ] 4. Grabbed state: from the press on the handle until release or cancel, the kit's `.editor-block` carries `data-carried`. While it does, `.editor-block` has a ground token fill (`var(--ground)`, so it trades in dark) and wears `--editor-shadow`; the cms wrapper that holds the transform is not the kit's to style, and the cursor is `grabbing`. It is instant, with no transition. It is gone after release and after cancel. Checked in both themes.
- [ ] 5. Names: the kit exports `blockLabel(name, { alt, index, total })`. With alt text it returns "Image: " plus the alt, cut to 60 characters with "…" when longer. With no alt and more than one block of that type it returns "Image 2 of 3". With no alt and only one of its type it returns the bare name. It numbers by position on the page, so the numbers change after a move. The whole-page story uses it, so no two frames on that page share a name. announced: the new name on the frame's Tab stop, and "<name> selected". focus: stays where it is.
- [ ] 6. Header mode: `BlockFrame` takes `fixed`. With it and selected, the frame draws its outline and its Tab stop and says "<label> selected". It draws no handle and no points, and no columns line is ever said. `onResize`, `onMove`, `onDragStart`, `onDrag` and `onDragEnd` become optional. The whole-page story's header uses it. focus: Tab goes from the frame into the header, then to the add line.
- [ ] 7. The left points' column: on a one-line block the left points keep their column over the handle only in the two 9 by 4px corner slivers of the tab's face that stand outside the block's top and bottom edges. The handle wins everywhere else on its tab's face. A press on a left point's centre or on its dot still resizes on a one-line block, and one story play presses the dot's centre on a one-line block and expects a resize.
- [ ] 8. `docs/direction.md` names the carried block in its shadow lines and its palette lines, in this PR.
- [ ] 9. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- focus
- block selected
- bottom point focused
- stacked in a narrow canvas
- carried
- header selected
- one-line block selected
- named blocks
- longest string

## Data to cover

- Longest realistic string: the alt text a person typed for an image. The longest in the repo is `stress.alt` in `stories/fixtures.ts`. Past 60 characters the name is cut, criterion 5.
- The alt text can be absent. The name then falls back to the block's position among its kind, or to the bare name, shown in the state named blocks.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

none, the kit's own stories are the reference (`stories/BlockFrame.stories.tsx`, `stories/EditPage.stories.tsx`)

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- `components/editor/FloatingBar.tsx`, `PointerMenu.tsx`, `PointerDot.tsx`, `PageMenu.tsx` and `keys.ts`: not edited
- A new editor section in `app/globals.css`: existing rules are edited in place, and a new rule sits beside the rule it belongs to
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. What the cms window has to do is listed in the PR body under "For the cms window": call `blockLabel` in `lib/puck/frames.tsx`, pass `fixed` on the header frame and drop its no-op callbacks, and leave Duplicate and Delete out for the header.
- The "+" pointer look, the Divider's 44px band and the checkbox tick: already on main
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

- `docs/direction.md`, its shadow lines and palette lines
- `docs/atelier-status.md`, where the stale polish list under Owed is trimmed at wrap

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

G9: about 120 source lines (120 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and tries the carried look on a block, and the Tab pass through the four points. It needs nothing new.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

None.
