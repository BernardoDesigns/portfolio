# SPEC: Pointer dot: the cursor is the edit dot

## Goal

In edit mode the mouse wears a dot with a pencil in it, and the thing a click would grab wears a dashed outline. This is the first half of "pointer menu part 2": the dot and the outline only, as a presentational piece of the kit that the cms window wires to the real pointer later.

Core task: none, visual-only
Proof: `npx vitest run tests/site/pointer-dot.test.ts` passes and the PointerDot stories render in every state below

Source of truth: `docs/direction.md` for every value, and artboard 12 of the sketch for the look. Bernardo approved the criteria on 2026-12-12, with the dot at 32px.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies with a mouse. The tension: the dot replaces the cursor, so it has to feel like his hand, but it must never get between his hand and the page. It trails for one pour and then it is simply where the pointer is.

Promises:

- It never takes a click or a selection.
- Touch, pen and keyboard get no dot.
- The dot is only on what a click would edit: a field, a block, and in a case study's header the title and the cover. Anything that can not be edited keeps the browser's own pointer: the page's ground, a rule, the GitHub graph, the bar, the footer, the gap between two blocks (Bernardo, Dec 25, 2026). One rule says where, `editedAt` in `lib/edit/pointer-yields.ts`, for home, photography and a case study's canvas, and the stylesheet hides the cursor by the same selector (`UNDER_DOT`).
- Inside an open field, and over menus and layers, the normal cursor shows.
- Over the page's own links and buttons the hand shows (Bernardo, Dec 16, 2026). A link inside a block or a field keeps the dot, because a click there edits it.
- Over the hero numbers' own controls, "Add a highlight" and each number's ×, it shows as well, though they sit in the header (Bernardo, Dec 22, 2026).

## Acceptance criteria

- [ ] 1. `components/editor/PointerDot.tsx` draws a 32px Ink dot with a pencil glyph and no label, centred on the pointer, with a 1px Poured grey outline so it reads on the Ink header wall, and the `--editor-shadow` token. It is aria-hidden and has pointer-events none, so it never takes a click or a selection. announced: nothing. focus: stays.
- [ ] 2. It follows a `point: { x, y } | null` prop in top-window coordinates (null hides it), with the motion-lab curve and 320ms, as one pour per move: the dot reaches the pointer within 320ms of the first move, then sits on it each frame until the pointer rests. It is moved by translate only, one update per frame, and no frame is scheduled while the pointer is still. A dot that was hidden appears on the pointer with no pour.
- [ ] 3. It shows only for (hover: hover) and (pointer: fine). Touch, pen and keyboard get no dot.
- [ ] 4. Reduced motion: the dot sits exactly on the pointer, no trailing.
- [ ] 5. Hover outline: a dashed 1px Ink outline for `[data-edit-hover]` on the canvas, Poured grey on the Ink header wall.
- [ ] 6. cursor: none on the canvas (whatever carries `data-edit-canvas`) only over what a click would edit (Bernardo, Dec 25, 2026; at first it was the whole canvas), outside open text fields, where an open field is a contenteditable, input or textarea that has focus. Inside an open field, and over menus and layers, the normal cursor shows. The block frame's handle and points and the add line's "+" keep their own cursors.
- [ ] 7. The kit exports `pointFromEvent(event, frame?)`: it returns null for a touch or pen pointer, and for a mouse the point in top-window coordinates, adding the iframe's offset when a frame is passed.

## States to cover

- default
- hover
- hover on the header wall
- hidden
- open field
- reduced motion
- no hover device

## Data to cover

none, not data-driven

## Motion to cover

- follow | state: default | starts: pointer over the canvas | not filmable: the render harness's motion mode does not support Storybook targets yet

## Visual baseline

https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk (artboard 12, "The cursor is the edit dot", panel 1; the dot is 32px, not the sketch's 30)

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The glide from the dot into the menu, and the menu itself (the second half of the ticket)
- `components/editor/FloatingBar.tsx`, the `.editor-bar` styles and every existing rule in `app/globals.css`: all of this build's CSS is one new block at the very end of the file
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. The wiring forwards the pointer later, from the "For the cms window" list in the PR body.
- `tests/site/editor-kit.test.ts`, except one new entry in its outline allow-list and one in its shadow allow-list
- `docs/direction.md`, except one new line for the pointer follower and the new places in its two palette lines: the Ink dot fill, its Poured grey outline, and the dashed hover outline (Ink, Poured grey on the header wall). Its motion-lab reference line stays as it is and is listed as owed in the PR.
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/edit/`
- `app/edit/`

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

G9: about 85 source lines (85 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and moves a real mouse over the PointerDot Follow story: the dot pours to the pointer once, then rides it, and rests when the hand rests. It needs nothing new.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Pinned to the selected block (Dec 27, 2026)

Bernardo reversed the earlier choice not to park the dot on what is selected. While a block is selected (its frame is drawn), a second dot, `.editor-pin`, sits on the middle of the frame's top edge: clear of the four corner points and the handle at the left edge. It is a child of the frame (`components/editor/BlockFrame.tsx`), so it moves with the block exactly, on a scroll too; a first version drawn in the top window and moved by script trailed the block, and took the dot off the mouse, and he asked for both back the same day. The mouse's own dot is unchanged: it wears the pointer over everything a click would edit, selected block included.

## Open questions

- Whether the pour at the start of every move feels like his hand or like lag. Owner: Bernardo, on the Follow story.
- The direction's motion-lab reference still says "not: the cursor follower section". Owner: Bernardo, once the bar rewrite in the other session has landed.

### The pin on a field, and the menu on a scroll (Dec 27, 2026, 11:35 ET)

Bernardo's rule: "any content block on the page that has a sub menu gets the pinned edit pointer treatment". A field that opens the menu with no frame around it (the header's summary) gets `.editor-pin[data-field]`, drawn in the canvas page's body by `lib/puck/chrome.tsx` at the middle of the field's dashed top line, in page coordinates, so it scrolls with the page. A framed block keeps the frame's own pin; there is never two.

The menu still fluttered behind its block after PR 305. The browser scrolls the canvas ahead of its script, so a menu in the top window is always placed one frame late. While the menu is up, `chrome.tsx` takes the canvas's wheel events (`lib/puck/wheel-scroll.ts` says which), scrolls the page itself and places the menu in the same step. A pinch, a sideways swipe, a wheel over something that scrolls by itself, and a wheel at the page's end stay the browser's. Cost: a notched mouse wheel moves in steps, without the browser's glide, while a menu is up. Scrollbar drags and keys still scroll the browser's way.
