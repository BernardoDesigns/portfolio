# SPEC: The editor's selected and hover look: heavy when on, quiet at rest, an underscore under the pointer

## Goal

A pressed toggle on the editor's pills stops sitting on a Poured grey chip. It reads heavier instead, the controls that are not on rest quieter, and the pointer draws a 2px underscore that grows from the label's centre. Bernardo's words (Dec 12, 2026): "the selected items should just be more bold or heavier.. not recieve a bg fill", then "I like b too, make sure the muted items have hover states, let's use the underscore from option c as the hover state with motion animate inward out" (artboard 14 on the editor sketches canvas: B is heavy and quiet rest, C is the underscore).

Core task: none, visual-only

Proof: `npm test` passes, including tests/site/editor-kit.test.ts rewritten for the new rules and a contrast check of the 60 percent rest type in both themes, every FloatingBar, EditorLook and PointerMenu story play passes in the static Storybook build, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/editor-selected-weight/` show every state below.

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: what is on has to read at a glance in a two colour pill, without a fill that turns the menu into a row of buttons.

Promises:

- No fill marks a selected or hovered control. Publish keeps its own fill.
- A label never moves or changes width when it turns on, off or is hovered.
- Every control keeps a visible focus ring and its 44px target.

## Acceptance criteria

- [ ] 1. A pressed toggle (H2, H3, Bold, Italic, List, Quote, the size chips, an active Link) has no chip fill and no rule at rest. Its label is at weight 700, the heaviest the shipped JetBrains Mono declares (`app/fonts/index.ts`, 400 to 700), at full strength. Its width does not change. announced: unchanged, the button's pressed state. focus: unchanged.
- [ ] 2. In the element menus (the pointer menu, and the bar's text, image and block modes) every enabled control that is not pressed sits at 60 percent type opacity at rest, and that type keeps a contrast of at least 4.5:1 on the pill's fill in light and dark. If 60 percent falls short, the lowest percentage that passes is used and the direction says so. The page tools (the bar's page mode and the status chip's tools) are not dimmed. Disabled stays at 40 percent.
- [ ] 3. Hover on any enabled bar, menu or chip control: the label comes to full strength, and a 2px rule in the label's colour grows from the label's centre out to the label's full width in 320ms on the pour ease, then shrinks back to the centre on leave. The weight does not change on hover. This replaces the Poured grey hover fill. Publish keeps its own fill.
- [ ] 4. Under prefers-reduced-motion the rule appears and goes at once. With no hover pointer (touch) the hover look never shows.
- [ ] 5. A disabled control draws no hover rule. A disabled pressed control keeps weight 700 at the disabled 40 percent, and the 1px hollow outline it has today goes.
- [ ] 6. The keyboard focus ring and the held ring are unchanged, and the focus ring stays Poured grey on the Ink pill (it no longer turns Ink under the pointer, since there is no hover fill).
- [ ] 7. The device previews keep their filled glyph for selected and take the hover rule like the rest.
- [ ] 8. docs/direction.md palette lines lose the chip fill, the chip under the pointer and the control fill under the pointer, and gain the 2px hover rule and the 60 percent rest type; its Editor chrome line says selected is weight. tests/site/editor-kit.test.ts follows.

Approved by Bernardo through the coordinator (Dec 12, 2026, 3:25 PM), criteria as the coordinator relayed them, 800 read as the heaviest declared weight, 700.

## States to cover

- default
- text mode
- selected
- hover
- selected and hover
- focus
- disabled
- disabled selected
- dark
- phone width

## Data to cover

none, not data-driven

## Motion to cover

- underscore | state: hover | starts: pointer over H3 in the text menu | not filmable: the render harness films no pointer hover

## Visual baseline

The pointer menu render shots in `.atelier/archive/` from B2 (selected chips, hover fill).

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The pointer dot and its glide (`claude/pointer-dot`, PR C)
- The page menu's rows, the block picker and the settings popover: they keep their own hover look
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
- `app/fonts/index.ts`: no new weight is declared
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

- `docs/direction.md`, the palette lines and the Editor chrome line on selected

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
- G11 Motion | exception: the underscore is a pointer hover the harness cannot film; the hand check below covers it, with Reduce motion on too

G9: about 40 source lines (40 x 1.0). Stop and ask past 350.

Riskiest slice: the 60 percent rest type. Why riskiest: it is the one change that can drop contrast below 4.5:1, most of all on the Poured grey pill in dark.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` and points at H3, Italic and Link in Editor / PointerMenu → Text Menu Under: the underscore grows from the centre and shrinks back on leave. With Reduce motion on in macOS, it appears and goes at once.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
