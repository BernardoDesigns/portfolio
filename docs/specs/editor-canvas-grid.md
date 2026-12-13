# SPEC: Editor canvas grid: blocks side by side on /edit

## Goal

The editor canvas places blocks on the 12 columns the way the public page does, so a pair set side by side on /edit is the pair the reader gets. This is the "Editor canvas" part of `docs/specs/resize.md` under "For the site window".

Core task: Put the text beside the picture.

The walk runs on a whole-page story in the cms markup, which holds local state. In it both blocks start full width: the image's right point is pulled in and the text's left point moved over until they share a row. No done-when line: nothing on the screen says the result in text, so a story play carries the proof. Criterion 6 still covers the drop.

Stories for this ticket mirror the cms markup exactly: `article > [data-puck-dropzone] > div[data-start][data-span] > .editor-block`. The older stories, with `.editor-block` straight under `article`, stay as they are and keep working.

Source of truth: `docs/direction.md` for every value.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, laying out a case study on /edit. The tension: the canvas adds frames, handles and add lines around every block, and none of that may move a block off the place the live page gives it.

Promises:

- /edit and the live page match.
- The two must not drift.
- Under 768 everything stacks.

## Acceptance criteria

- [ ] 1. One row rule: the public grid and placement rules in `app/globals.css` are widened, not copied. The drop zone is already the article's child and spans `1 / -1`: it takes `grid-template-columns: subgrid`, so its tracks are the article's seams, never a second 12-column grid that only matches while the drop zone has no padding. The item rules read `:is(article, [data-puck-dropzone]) > [data-start]` and `> [data-span]`. Same longhands, same 768 breakpoint, same row gap, same `align-items: start`. The article's bottom padding stays on the article only.
- [ ] 2. Direct child only: on the canvas only the drop zone's direct child is placed. The block root inside the frame also carries `data-start` and is not placed a second time.
- [ ] 3. No drift, checked two ways. A site test fails if any grid or placement rule names one parent without the other. A story play lays the same pair out in the public markup and in the cms markup, and every block's left, width and top match within 1px at 768 and 1280.
- [ ] 4. Fills its item: inside a placed drop zone child, `.editor-block[data-span]` sets no width and no margin-left. A frame with no drop zone around it keeps today's rule, so the older stories do not change.
- [ ] 5. Row gap: the `[data-puck-dropzone] > * + *` margin-top rule is gone, the grid's row gap replaces it, and the test in `tests/site/editor-kit.test.ts` that pinned the margin pins the new rule.
- [ ] 6. Drops to its own row: with an image on columns 1 to 6 and text on 7 to 12, moving the image's right edge to seam 8 puts the text on the next row, still on 7 to 12. The later block in page order is always the one that drops. announced: "Columns 1 to 8 of 12". focus: stays on the point.
- [ ] 7. `seams()` in `components/editor/BlockFrame.tsx` measures the nearest `[data-puck-dropzone]` and falls back to today's parent when there is none. In a pair, the points on the text block read 7 to 12, and an arrow key on its left point writes start 6, span 7, and the text drops to its own row (criterion 6). Pressing back to start 7 puts it beside the image again. announced: "Columns 6 to 12 of 12". focus: stays on the point.
- [ ] 8. Stacks: under 768 every block is full width in page order, with no handle and no points, as today.
- [ ] 9. `BlockFrame` takes `resizable={false}`. Selected, the frame draws its outline and handle and no corner points. No columns line is said, `onResize` becomes optional, and move and drag work as before. focus: Tab goes from the handle to the add line.
- [ ] 10. Divider: a divider in the grid keeps its own room. The distance from the block above to the rule, and from the rule to the block below, matches the public page within 1px for the small, medium and large divider.
- [ ] 11. The "+" under a short block: beside a taller neighbour, the short block's add line sits under the short block at its own width and takes a press. A block added there goes next in page order after the short block. It has no placement, so it takes its own row.
- [ ] 12. Least room: a 2-column block on columns 11 to 12, last on the page with the page scrolled to its floor, has its menu and its settings open. Both lie wholly inside the viewport, or scroll inside themselves, at 768 and 1280. If it fails, that is a regression of the popover fix on main (PR 95); the Builder stops and reports.
- [ ] 13. Puck's own styles: a site test reads Puck's shipped stylesheet and fails if a drop zone rule there sets `display` or grid columns, or outranks ours. Proof inside the real canvas iframe needs the cms mount, so it is listed under Owed for the gate.
- [ ] 14. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- focus
- two blocks paired
- pair with one selected
- pair stacked at 375
- resized past its neighbour
- divider in the grid
- add line under the short block
- least room
- not resizable selected
- longest string

## Data to cover

- Longest realistic string: the stress text in `stories/fixtures.ts`, set in the 6-column half of a pair.
- The placement can be absent. The block then takes its own row, shown in the state default.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

none, the kit's own stories are the reference (`stories/BlockFrame.stories.tsx`, `stories/EditPage.stories.tsx`)

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Dragging a block sideways: the next ticket, `docs/specs/drag-beside.md`, which this build does not read from
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. What the cms window has to do is listed in the PR body under "For the cms window": pass `resizable` to `BlockFrame`, and note that `drop()` in `lib/puck/frames.tsx` ranks blocks by vertical middle, which two blocks in one row now share.
- `components/editor/PointerMenu.tsx` and the settings popover: a least-room failure there is a regression of PR 95, and the Builder stops and reports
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

- `docs/atelier-status.md`, where the Owed line for the proof in the real canvas iframe is added at wrap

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

G9: about 30 source lines (30 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and resizes a pair by mouse and by keys. It needs nothing new.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

None.
