# SPEC: Movable bar, option C: grip, six spots, fold to dot

## Goal

The floating editor bar sits over the page, and at the top centre it covers the case study title. Bernardo can move the bar to one of six spots with a grip, by pointer or by keys, and it stays where he put it across reloads and studies. A second PR folds the bar into a small dot that moves the same way.

Core task: Move the toolbar so it no longer covers the case study title.

The walk runs on the "whole page in edit mode" story, which holds local state. No text on screen proves the task, so criterion 14 checks it.

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the bar has to stay in reach of his hand while it keeps off the work his eye is on. At the top centre it lands right on the title, and no single fixed place suits every page.

Promises:

- once moved, the bar never "covers up content (the main case study title)"

## Acceptance criteria

PR 1: grip, drag, snap, remembered spot, bottom start, layers opening the right way, keyboard path

- [ ] 1. With no remembered spot, the bar starts at the bottom centre of the window, 16px above its bottom edge.
- [ ] 2. The bar's leading edge carries a grip: a 44px wide cell with a dot glyph in Poured grey, set apart by a 1px rule, with a grab cursor. It is a button named "Move bar, bottom centre", and its name always says the spot.
- [ ] 3. A pointer drag on the grip moves the bar with the pointer, kept whole inside the window. On release it settles at the nearest of 6 spots by the bar's centre: the top or bottom half of the window, and its left, middle or right third. Top and bottom spots sit 16px from that edge; left and right spots at the page margin; centre is centred.
- [ ] 4. A press on the grip that moves under 4px leaves the bar where it is.
- [ ] 5. A drag that is cancelled (the pointer is lost, or the window loses focus) puts the bar back at the spot it started from.
- [ ] 6. The spot is saved to local storage when the bar settles, and used on the next load of any /edit page, for any study. A missing or unreadable value means bottom centre. Where storage is unavailable the bar still moves and is not remembered.
- [ ] 7. Keyboard: the grip is the bar's first Tab stop. ArrowLeft and ArrowRight move it one column, ArrowUp and ArrowDown between top and bottom; at an edge the key does nothing. The spot is saved as after a drag. focus: stays on the grip. announced: "Bar moved to top right" (the new spot), once per move, nothing at an edge.
- [ ] 8. Esc during a drag puts the bar back where it started, and runs nothing else (no Done, no Exit, no layer close). With no drag live, the Esc contract is unchanged.
- [ ] 9. At a bottom spot the page menu, settings popover, link layer and alert layer open above the bar with an 8px gap; at a top spot they hang below as now. At a left spot a layer lines up with the bar's left edge, at a right spot with its right edge, at centre as now (the menu under Page, the others right-aligned). No layer runs past a window edge at 375, 768 and 1280. A layer taller than the room above or below the bar scrolls inside itself.
- [ ] 10. Text, image and block mode still change in place at every spot, the width moving from the spot's anchored side: left spots grow right, right spots grow left, centre both ways.
- [ ] 11. Under 768px the bar spans the window less the margin, so left, centre and right look the same: the grip moves it between top and bottom only, ArrowLeft and ArrowRight do nothing, and the saved column is kept for wider windows.
- [ ] 12. On release and on an arrow-key move the bar glides to the spot in 320ms on the pour easing; under reduced motion it jumps. While dragging it follows the pointer with no easing.
- [ ] 13. A window resize keeps the bar at its spot.
- [ ] 14. At 1280x800 in the whole-page story, the bar does not overlap the case study title at the bottom centre start, nor at a top spot it is moved to away from the title.
- [ ] 15. Unchanged: one bar, the drop shadow token and the 1px outline, all chrome in JetBrains Mono, no third color, no portals, no scroll position set by script. Script reads the pointer and keys and hands the place to the stylesheet. docs/direction.md is amended to say so.

PR 2: fold to dot (built after the coordinator's word, on its own branch from PR 1)

- [ ] 16. A Fold button sits right after the grip, named "Fold bar" with aria-expanded true. Pressing it closes any open layer, then folds the bar into a 44px Ink dot at the same spot. focus: the dot. announced: "Bar folded".
- [ ] 17. The dot is a button named "Show bar", aria-expanded false. Click, Enter or Space expands the bar back at the dot's spot. focus: the Fold button. announced: nothing beyond the focused control's name.
- [ ] 18. The dot drags by pointer and moves by arrow keys to the same 6 spots, with the same snap, saving, 4px click rule and announcement. Under 768px the dot can use all 6 spots, since it is small.
- [ ] 19. With unpublished changes or "Not saved", the dot shows a mark, a small Poured grey dot at its top right corner, and its name adds ", unpublished changes" or ", not saved", so the state is never color alone.
- [ ] 20. Whether the bar is folded is remembered with the spot.
- [ ] 21. While folded, a mode change (a block selected, text editing) does not unfold it; the dot's name says which tools it holds, as in "Show block tools".
- [ ] 22. Esc on the dot does what Esc on the bar does (Done or Exit), so the Esc contract holds.

Bernardo approved criteria 1 to 22 as written on Dec 12, 2026, including the additions the draft marked as the Builder's own and the guesses in 20 and 21.

## States to cover

- default
- top left
- top centre
- top right
- bottom left
- bottom right
- hover
- focus
- active
- dragging
- page menu at bottom
- popover at bottom right
- text mode at top left
- phone width
- reduced motion
- folded
- folded with unpublished changes
- folded focus

## Data to cover

none, not data-driven

## Motion to cover

- settle | state: dragging | starts: drag the grip
- step | state: top right | starts: press ArrowRight on the grip
- fold | state: folded | starts: click on Fold bar
- unfold | state: default | starts: click on Show bar

## Visual baseline

Artboard 9, "Movable bar: grip, dot, or both", on the canvas "Chromeless editor sketches": https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. The room at the canvas foot so the last block scrolls clear of a bottom bar is the cms lane's.
- Free placement off the six spots, and a spot per study
- A movable block picker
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

- `docs/direction.md`, the Editor chrome bar bullet, the script line and the Motion stack line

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

G9: about 340 source lines (340 x 1.0). Stop and ask past 350.

Split: PR 1 grip, drag, snap, remembered spot, bottom start, layers and keys (criteria 1 to 15), about 220 lines; PR 2 fold to a dot (criteria 16 to 22), about 120 lines.

Riskiest slice: drag and snap with the layers flipping. Why riskiest: if the layers cannot open cleanly at every spot, the bar cannot move at all.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and drags the bar in FloatingBar Spots and the whole-page story, then reloads to see the spot kept. It needs nothing new.
- The cms gate: the coordinator runs e2e/gate against the PR's head commit before it merges.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- PR 2's states (folded, folded with unpublished changes, folded focus) and the fold and unfold transitions are rendered with PR 2, not PR 1. Owner: the Builder.
