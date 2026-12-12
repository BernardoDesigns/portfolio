# SPEC: Editor look: 2px corners, pill bar, controls with no boxes, filled selected

## Goal

The editor chrome should look like the editor, not the public site. Every editor surface gets a 2px corner, the toolbar becomes a fully rounded pill as on the original sketch, its controls lose their own boxes and rules, and a selected control shows a filled icon or label instead of a heavier border. The look lives on the toolbar and layer components themselves, not on where the toolbar sits, so it holds when the pointer menu opens the same tools beside an element and the page tools from a chip.

Core task: none, visual-only

Proof: `npm test` passes the editor look checks in tests/site/editor-kit.test.ts, the EditorLook story plays (no control box past the pill's curve, filled selected with aria-pressed) pass in the static Storybook build, and the render shots under `.atelier/renders/editor-look/` show every state below.

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the editor has to read as a tool sitting over the work, unmistakably apart from the published page, while staying as quiet as the site: two colors, one typeface, no new ornament.

Promises:

- "a 2px radius on all edges to visually differentiate from the front end"
- the floating tool bar "rounded like how it was sketched"
- "all buttons should honor the component's container and not be a box within the rounded container"

## Acceptance criteria

- [ ] 1. Two editor-only tokens exist: `--editor-radius: 2px` and `--editor-radius-bar: 999px`. Only editor kit rules read them. A test checks that no public-site rule reads them.
- [ ] 2. These take `--editor-radius`: the page menu, the settings popover, the block picker, the link layer and the message layer, the sign-in dialog, text fields, the checkbox, the add button, the drag handle tab, and every button inside a layer (menu items, dialog buttons, Try again in a layer). The block frame's outline and corner points stay square.
- [ ] 3. The bar is a fully rounded pill (`--editor-radius-bar`), as on the original sketch artboards of "Chromeless editor sketches". It keeps its Ink fill, 1px Poured grey outline and the drop shadow token. The pill shape is set on the bar component (`.editor-bar`), not on its wrap or its position.
- [ ] 4. The bar's controls have no box of their own: no per-button border, and no full-height rules between groups. Groups are separated by short 1px Poured grey hairline dividers, 20px tall and vertically centred, which never touch the bar's top or bottom edge. The pinned end is set apart the same way.
- [ ] 5. Hover, pressed and focus shapes stay inside the bar's shape. A control at either end of the bar (the first control, Publish, Done) takes the pill's rounded end on that side. No square corner shows past the curve, in light and dark, at 375, 768 and 1280. Inner controls take `--editor-radius`.
- [ ] 6. Publish keeps its full traded fill, shaped by the pill's right end. Disabled, its 1px outline follows the same shape.
- [ ] 7. The scrolling strip under 768 is clipped to the pill: a control scrolling out at the left end never shows a square corner past the curve. The chevron cell has no box, and its hint is unchanged.
- [ ] 8. Selected is shown by a filled icon, not a heavier border: "the border thickness is the wrong way to show it as selected.. I think we should fill the icon". The selected device preview shows the filled version of its glyph, the others the outlined version. aria-pressed stays, so selected is never shown by color alone.
- [ ] 9. Text toggles with no icon (H2, H3, Bold, Italic, List, Quote, Inline, Wide, Full) show on as a filled label: a Poured grey chip with `--editor-radius` behind the label, inset 6px inside the 44px cell, with Ink type. Hover stays the full cell trade, so on, hover, and on under hover are three looks you can tell apart.
- [ ] 10. With nothing selected and nothing hovered, no bar control shows a border. This fixes "something visually weird with borders on the buttons when nothing is selected", where the group rules met the selected button's 2px outline unevenly.
- [ ] 11. The held look (a 2px ring 4px inside the control) and the Poured grey focus ring follow the control's shape: `--editor-radius` inside, the pill end at an end control.
- [ ] 12. Still true: two colors only, no red or green, JetBrains Mono, the one drop shadow token, 44 by 44px targets, a visible focus ring on every control, no portals, one bar. No new dependency.
- [ ] 13. docs/direction.md is amended: the editor chrome lines say 2px corners and the pill bar, the divider line describes short hairlines, and "a mark that is on wears a 1px Poured grey outline" becomes the filled icon or label. The palette lines change where a place changes (the dividers, the pressed mark).
- [ ] 14. Stories show every bar mode in light and dark at 375, 768 and 1280, with a play that checks no control's box shows outside the bar's rounded shape and one that checks each selected toggle has its filled look and aria-pressed true. The page menu, settings popover, block picker and sign-in dialog show their 2px corners.

Bernardo approved criteria 1 to 14 as written on Dec 12, 2026, with the three guesses: the block frame stays square (2), the filled chip for text toggles (9), and the 20px dividers (4).

## States to cover

- default
- text mode
- image mode
- block mode
- hover
- focus
- active
- selected
- selected hover
- disabled
- dark
- phone width
- strip scrolled
- page menu
- settings popover
- block picker
- sign-in dialog
- link layer

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

The original sketch artboards of "Chromeless editor sketches", and artboard 10 for the look: https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
- Where the bar sits, the pointer menu and the status chip (the next ticket)
- The public site's look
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

- `docs/direction.md`, the editor chrome lines and the palette lines the look changes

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

G9: about 60 source lines (60 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count; most of this ticket is CSS, plus the filled device glyphs.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and looks at FloatingBar and the whole-page story in light and dark.
- The cms gate: the coordinator runs e2e/gate against the PR's head commit before it merges.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
