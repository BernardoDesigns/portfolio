# SPEC: Pointer menu B1: the bar split into shared pieces, three look fixes, and a field class for cms

## Goal

Pointer menu PR 1 (`docs/specs/pointer-menu.md`, criteria 1 to 16) came to about 606 source lines against the stop line, so it splits in two. This first PR changes nothing anyone sees in the bar's behaviour. It splits FloatingBar into pieces the pointer menu and the status chip reuse, fixes the three look items the editor look left open, and gives cms a class for a text field outside a popover. PR B2 (`docs/specs/pointer-menu.md`) stacks on it with the menu and the chip.

Core task: none, visual-only

Proof: `npm test` passes, including the bar's existing checks in tests/site/editor-kit.test.ts unchanged except for the three look fixes and the field class, every existing FloatingBar and EditorLook story play passes in the static Storybook build, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/pointer-menu-b1/` show every state below.

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the pointer menu needs the bar's tools in a new place without the bar, which still runs /edit today, changing at all.

Promises:

- The bar works exactly as before until the cms window switches to the pointer menu.
- Nothing about the bar's look changes except the three fixes below.

## Acceptance criteria

- [ ] 1. FloatingBar is split into shared pieces (Pill, ElementTools, PageTools, PublishTool) that the pointer menu and the status chip will reuse. The bar's props, modes, controls, toolbar names ("Text tools", "Image tools", "Block tools", "Page tools"), control names, keyboard behaviour and layers are unchanged, and every existing FloatingBar and EditorLook story play passes unchanged.
- [ ] 2. No Ink lies under an enabled Publish, so its Poured grey fill meets the pill's outline with no dark seam between the two curves, at 1x and 2x.
- [ ] 3. On the bar, the keyboard focus ring sits 4px inside its control, as the held ring does, so it never reads as a full-height box against the pill. announced: unchanged. focus: unchanged.
- [ ] 4. A selected chip on the bar's first control sits 9px in from each side, so its corners clear the pill's left curve.
- [ ] 5. One standalone class, `.editor-input`, gives a text input outside a popover or picker the kit field look (2px corner, 44px high, 1px Poured grey outline). The cms window puts it on the link layer's input in `lib/puck/chrome.tsx`.
- [ ] 6. docs/direction.md says the focus ring's 4px inset and the first control's 9px chip inset.

These come from the editor look's open Critic findings 3 and 6, the H2 chip seen in its re-rendered text-mode shot, and the coordinator's kit ask (Dec 12, 2026). Bernardo approved the split on Dec 12, 2026 (option 1, keep the 400 line cap).

## States to cover

- default
- text mode
- selected
- focus
- disabled
- dark
- phone width

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

The editor look's render shots in `.atelier/archive/20261212T191350Z-claude-editor-look/`

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The pointer menu and the status chip (PR B2)
- The pointer dot, the hover outline and canvas cursor rules (`claude/pointer-dot`)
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

- `docs/direction.md`, the bar's focus ring and chip lines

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

G9: about 320 source lines (320 x 1.0). Stop and ask past 350.

Riskiest slice: the FloatingBar split. Why riskiest: a refactor that drops one prop or control name breaks the cms wiring on /edit today.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and Tabs through the FloatingBar story in each mode.
- The cms gate: the coordinator runs e2e/gate against the PR's head commit before it merges.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
