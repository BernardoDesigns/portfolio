# SPEC: Editor polish 1: the kit's rough edges, handle first

## Goal

The editor kit is wired into /edit, and using it turned up a list of small rough edges. This ticket files them down in the site lane: the drag handle wins over the corner points on short blocks, held controls look held, the page menu hangs under Page and takes its keys, the picker and popover hand focus back properly, the live regions stay quiet until there is something to say, the canvas gap and field styles move into the stylesheet, and the bar and its layers lift off the page on a drop shadow.

Core task: Move the divider down one place.
Core task done when: "Unpublished changes"

The walk runs on the "whole page in edit mode" story, which holds local state.

Source of truth: `docs/direction.md` for every value. Where this ticket changes a value, direction.md changes with it in the same PR.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

Bernardo, editing his own case studies. The tension: the chrome has to be there when his hand goes for it and gone when his eye goes to the work. A handle he cannot grab, or a bar that sits flat on top of his title, both break that.

Promises:

- The handle must always be grabbable.
- Esc never throws away page edits.
- One floating bar at a time, never a second bubble.

## Acceptance criteria

Item 13 of the brief first

- [ ] 1. Handle wins: on a selected block of any height the handle tab takes a press and starts a drag, from its left edge to the column the left points' dots stand in (12px out from the block edge). Under 76px the rest of the points' hit areas sit under it. A left point always takes a press at its own centre and on its dot, and stays reachable by keyboard. (Amended after the cms gate: a drag from the centre of "Resize left edge" on a one-line Text block must resize.)

Kit polish

- [ ] 2. Held look: a bar, menu or picker control held down (pointer or Space) shows its hover look plus a 2px ring 4px inside its edge, in its type color.
- [ ] 3. Page menu sits under Page: its left edge at Page's left edge, pulled left only as far as keeps it inside the bar, at 375, 768 and 1280.
- [ ] 4. Page menu keys: Enter or Space fires an item once. Tab closes it and focus goes to the control after Page, Shift+Tab to the one before. The picker gets the same Tab rule around its "+".
- [ ] 5. SignInDialog sits centred in the viewport. The error line grows it from the centre.
- [ ] 6. Phone fit: at 375, page mode, with "Unpublished changes" or "Not saved" plus Try again, the pinned end and at least one whole control fit, nothing cut or wrapped. Under 480 the bar margin goes to 8px and control padding to 6px.
- [ ] 7. The add line "+" trades colors under the pointer, like a bar control.
- [ ] 8. Divider: its frame Tab stop and press target are 44px tall, centred on the 6px rule. CSS only. An add line's "+", shown or not, always wins over the band; the band takes the rest. (Amended after the cms gate.)
- [ ] 9. The settings checkbox shows an Ink tick on its Poured grey fill when checked.
- [ ] 10. Live regions say something or are absent. The bar's mode line is empty on first render and says the mode only when it changes. A block frame's two lines mount on the selected block only: "<name> selected" once it is selected, and the columns line only after a resize step. The picker's no-match line and sign-in's "Checking…" stay as they are.
- [ ] 11. Picker: closing gives focus back to its "+" (inside the canvas iframe too), and a press outside the picker and its "+" closes it, with focus left where the press put it.
- [ ] 12. Popover: when what opened it is gone (a page menu item), focus goes to Page. A mousedown inside it stops there, so fields take a click in the bar slot.
- [ ] 13. A stylesheet rule for the canvas gap (`.case-study [data-puck-dropzone] > * + *`), plus `.editor-field` and popover styles for file fields, fieldsets and plain buttons, with a story. The PR body carries a "For the cms window" note on the stopgaps cms can drop.
- [ ] 14. Direction palette lines updated for the held ring, the "+" hover and the tick.
- [ ] 15. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.
- [ ] 16. Drop shadow: the floating bar and the layers that hang from it (page menu, block picker, settings popover) wear one shadow token, `--editor-shadow`, built from Ink alone so it never glows in dark. The 1px opposite-token outline stays. direction.md's "no shadow" lines are amended to match, and the bar stories show it in light and dark.

Criterion 10's BlockFrame half was added on the coordinator's ruling after the first list went out. Criterion 16 was added on Bernardo's own word in the thread. The draggable bar, or a floating dot that expands, is its own ticket and is not built here.

## States to cover

- default
- hover
- held
- focus
- disabled
- block selected short
- page menu open at 375
- picker open
- settings popover open
- checked
- sign-in error
- bar shadow in light
- bar shadow in dark

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

none, the kit's own stories from S9 are the reference

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- A draggable bar or a floating dot (its own ticket)
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. The stopgaps there are named in the PR body for the cms window to drop.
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

- `docs/direction.md`, its palette lines, the Publish bullet and the two shadow lines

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

G9: about 110 source lines (110 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and checks BlockFrame ShortBlockSelected and ShortBlockPress, FloatingBar PageMenuUnderPage, PhoneFit, ShadowLight and ShadowDark, PageMenu Keyboard and TabClosesMenu, AddBlockLine Hover, SettingsPopover UploadFields, and SignInDialog Default. It needs nothing new.
- The Vercel preview from the PR: the public pages are unchanged. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Whether the shadow should stay once the bar can move off the title. Owner: Bernardo, with the draggable bar ticket.
