# SPEC: Pointer menu: tools beside the element, a status chip, and the cursor as the edit dot

## Goal

Bernardo edits a case study without a bar covering the work. Clicking an element opens that element's tools right under it, or above it when there is no room below, and clicking anywhere else folds them away. The page tools live in one small status chip parked at the bottom right. A second PR turns the pointer into a 32px pencil dot that glides into the menu on a click.

Core task: Make the case study title bold, then publish the page.

Core task done when: "Live"

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the tools have to be right where his hand is, while never sitting on the work his eye is on. A fixed bar either covers the title or sits far from the element he is changing.

Promises:

- "I will mouse over the element I want to change, click and then it animates to the appropriate menu"
- "place[s] itself under or above the selected field that is being edited"
- "I will make edits and then click elsewhere, that is the definition of done"

## Acceptance criteria

PR 1: the anchored menu and the status chip (criteria 1 to 16)

The menu

- [ ] 1. Selecting an element (by click, tap, or Tab then Enter) opens that element's menu: text, image or block tools, the same controls as today's bar modes. One menu at a time. announced: the toolbar's name ("Text tools", "Image tools", "Block tools"), once. focus: stays on the element.
- [ ] 2. The menu sits 8px under the element's box, its left edge on the element's left edge, kept whole inside the window. With no room below it sits 8px above. It never covers the selected element, and it flips only when the room runs out, never back and forth.
- [ ] 3. The menu follows its element as the canvas scrolls or the element changes size, including when the element is partly scrolled out of view. It is never pinned to a window edge.
- [ ] 4. A press on anything that is not an element folds the menu and keeps every edit, and so does Esc with no layer open. There is no Done button. A press on another element moves the menu to that element. announced: nothing on a fold. focus: the element that was selected, after Esc.
- [ ] 5. An empty press never opens the page tools.
- [ ] 6. Inside an open text field the normal text cursor shows, so text can be selected.

The status chip

- [ ] 7. One chip parked 16px from the bottom right of the window: a dot, then the status words as the cms wiring passes them ("Saved · draft", "Saving", "Unpublished changes", "Live", "Not saved"). It is the only parked thing on the page and it never moves. A polite live region says a change of status once.
- [ ] 8. A press on the chip opens the page tools above it: previews, undo, redo, Page, Publish, and Try again beside Publish when a save failed (added Dec 12 on the coordinator's word, as the bar has it). An outside press or Esc closes them. focus: back on the chip. announced: "Page tools" on open.
- [ ] 9. Exit edit mode stays in the Page menu (Esc never leaves the editor, as decided Dec 11).
- [ ] 10. Under 768px the chip shows only its dot, with the status words as its accessible name. The page tools span the window less the margin, scroll as today's strip does, and open above the chip.

Layers and Esc

- [ ] 11. The link layer and the settings popover hang from the menu on the side away from the element (below a menu that sits under it, above one that sits over it), left-aligned with the menu. The page menu and the messages layer hang above the chip. The block picker stays under its add line.
- [ ] 12. Esc closes the top layer only: an open layer first, then the menu or the page tools. Edits are never thrown away. focus: back on whatever opened the layer, and after a fold on the selected element. Esc pressed inside the canvas iframe works the same way, routed by the cms wiring as today.
- [ ] 13. The chip is a normal Tab stop, last in the edit chrome. The toolbars keep their accessible names ("Text tools", "Image tools", "Block tools", "Page tools") and every control keeps its name; only Done goes away.

Look and limits

- [ ] 14. The menu and the chip wear the editor look (pill, 2px corners, hairline dividers, filled selected), the drop shadow token, two colors, JetBrains Mono, 44px targets and a visible focus ring. No portals.
- [ ] 15. Under reduced motion the menu appears in place and folds with no movement.
- [ ] 16. At 375, 768 and 1280 the menu never covers the selected element, the chip never covers the case study title at scroll top, and the menu and chip never overlap: where they would meet, the menu sits above the element.

PR 2: the dot and the glide (criteria 17 to 21). The dot itself (17, 18, 20, 21) is built in its own PR on `claude/pointer-dot` (`docs/specs/pointer-dot.md`, `components/editor/PointerDot.tsx`). This ticket's PR 2 keeps only the glide and unfold (19).

- [ ] 17. In /edit with a mouse or trackpad ((hover: hover) and (pointer: fine)), the pointer over the page is a 32px Ink dot with a pencil glyph and no label. It trails the pointer with the motion-lab cursor follower's 320ms pour ease and rests when the pointer rests. It never takes a press or a selection, and it is aria-hidden. Over the chip, menus and layers the normal pointer shows.
- [ ] 18. Hovering an editable element gives it a dashed 1px Ink outline, Poured grey on the header wall. That outline says what a press will select.
- [ ] 19. A press on an element makes the dot glide to the menu's place and unfold into the menu in 320ms. A fold plays it back to the pointer, which is the dot again.
- [ ] 20. Touch, pen and keyboard get no dot and no glide: the menu opens in place, as in PR 1.
- [ ] 21. Under reduced motion the dot sits exactly on the pointer with no trail, and the menu appears in place.

Bernardo approved criteria 1 to 21 on Dec 12, 2026 ("Approve both"), with the dot at 32px. Criteria 3, 6 and 16 were the Builder's own additions in the draft and stand.

## States to cover

- text menu under
- text menu above
- image menu under
- block menu under
- menu scrolled
- folded
- chip saved
- chip unpublished
- chip not saved
- page tools open
- page menu open
- settings under menu
- link layer under menu
- phone width
- hover
- focus
- disabled
- reduced motion

## Data to cover

none, not data-driven

## Motion to cover

- glide | state: text menu under | starts: click on the case study title | not filmable: the press lands inside the canvas iframe, which the render harness cannot drive
- unfold | state: text menu under | starts: click on the case study title | not filmable: the press lands inside the canvas iframe, which the render harness cannot drive
- fold | state: folded | starts: click on the page ground | not filmable: the press lands inside the canvas iframe, which the render harness cannot drive

## Visual baseline

Artboards 12 "The cursor is the edit dot: storyboard" and 13 "Three gaps the dot leaves, with picks" on the canvas "Chromeless editor sketches": https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. The cms window wires the element box, outside presses, Esc from the canvas and (PR 2) the pointer, against the signatures in `components/editor/PointerMenu.tsx`.
- The block picker's placement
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

- `docs/direction.md`, the editor chrome lines, the script line, the Motion stack line and the palette places the menu, chip, dot and hover outline change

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

G9: about 370 source lines (370 x 1.0). Stop and ask past 350.

Split: PR 1 the anchored menu, status chip and layers (criteria 1 to 16), about 250 lines; PR 2 the pencil dot, hover outline and glide (criteria 17 to 21), about 120 lines.

Riskiest slice: the anchored menu with its layers. Why riskiest: if the menu cannot sit beside a moving element inside the iframe without covering it, nothing else in the ticket helps.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and opens the whole-page story: press the title, make it bold, press the page ground, open the chip and publish.
- The cms gate: the coordinator runs e2e/gate against each PR's head commit before it merges.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- The dot's states and its follow transition are rendered in the pointer dot's own PR (`docs/specs/pointer-dot.md`). Owner: Bernardo's site window.
- The core task needs the cms wiring to run end to end; until it lands, PR 1's walk runs on the whole-page story with stand-in wiring. Owner: the coordinator.
