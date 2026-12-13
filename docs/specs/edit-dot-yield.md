# SPEC: The edit dot yields: it fades out where the real cursor takes over

## Goal

On /edit the edit dot keeps riding the pointer after an element is selected, and it sits on the text I-beam, on the "+" and on the frame's handle, where the canvas already gives the cursor back. Bernardo's words (Dec 12, 2026): "the bubble needs to park itself nearby ... so that I can select the text (currently its following me and cover up the OS's natural text selector)". Of the four ways on the ParkDot board (Chromeless editor sketches), he chose C, Yield: "Lets go with C and park A for the future polish round." The dot keeps following on the open page and fades out over the selected element, over text being edited and over any control. Nothing parks.

Core task: none, visual-only

Proof: `npm test` passes, including tests/site/pointer-dot.test.ts for the places the dot yields and the fade, every PointerDot story play passes in the static Storybook build, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/edit-dot-yield/` show every state below.

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the dot is the editor's signature on the open page, and the moment he works inside an element it has to get out of the way of the cursor his hands already know.

Promises:

- The dot never sits on the real cursor: wherever the canvas shows the real cursor, the dot is gone, and wherever the dot shows, the real cursor is hidden.
- Nothing parks or jumps: the dot only fades out and back in where the pointer is.
- The open page keeps today's dot, pour and outline.

## Acceptance criteria

- [ ] 1. Over the selected block (the block wearing the frame), over an open field (an input, a textarea or a contenteditable that has focus), over the frame's handle and points and over the add line's "+", the dot fades out in 320ms on the pour ease and the real cursor shows: the I-beam over text, the control's own cursor over a control. announced: nothing, the dot is aria-hidden. focus: unchanged.
- [ ] 2. When the pointer leaves those places the dot fades back in on the pointer in 320ms on the pour ease, with no pour across the page: while it was faded it kept the pointer's place.
- [ ] 3. Everywhere else on the canvas the dot follows as it does today. Nothing parks.
- [ ] 4. The kit answers where the dot yields with one exported function, `yieldsTo(target)`, which names the same places as the canvas's cursor rule plus the selected block, and `PointerDot` takes a `quiet` prop. The cursor rule gains the selected block, so the dot and the real cursor never show together and never both go.
- [ ] 5. Under prefers-reduced-motion the dot goes and comes back at once. With no hovering, fine pointer there is still no dot.
- [ ] 6. docs/direction.md's line for the pointer follower says where it yields and that it fades. tests/site/pointer-dot.test.ts follows.

Approved by Bernardo in the project thread (Dec 12, 2026, 6:52 PM ET): option C, Yield, from the ParkDot board.

## States to cover

- default
- over the selected block
- over an open field
- over the add line
- over the handle
- reduced motion
- dark
- phone width

## Data to cover

none, not data-driven

## Motion to cover

- yield | state: over the selected block | starts: pointer over the selected quote | not filmable: the render harness films no pointer hover, and the fade is a pointer move

## Visual baseline

The pointer dot render shots in `.atelier/archive/` from the pointer dot ticket.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Park in the menu (option A on the board): parked for a later polish round
- The pointer menu, the status chip and their looks
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. The cms window wires `yieldsTo` and `quiet` in `lib/puck/chrome.tsx` from the PR's "For the cms window" list.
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

- `docs/direction.md`, the pointer follower's line under Light and motion

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class, prop and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G11 Motion | exception: the fade happens on a pointer move the harness cannot film; the hand check below covers it, with Reduce motion on too

G9: about 40 source lines (40 x 1.0). Stop and ask past 350.

Riskiest slice: the selected block's cursor. Why riskiest: the stylesheet gives the real cursor back over the selected block at once, but the dot only fades there once the cms window passes `quiet`, so until it is wired both show over a selected image.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` and moves the mouse in Editor / PointerDot → Yield: onto the selected quote, the "+" and the open field the dot fades and the real cursor shows; back on the page it fades in on the pointer. With Reduce motion on in macOS it goes and comes back at once.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
