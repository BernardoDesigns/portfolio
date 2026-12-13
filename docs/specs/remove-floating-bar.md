# SPEC: Remove the old floating bar

## Goal

The editor moved to the pointer menu and the status chip on 2026-12-12, and the movable bar was shelved for good. The old `FloatingBar` stayed only because the cms imported its types. PR 113 (merged Dec 13) repointed every cms import to `components/editor/types.ts`, so nothing in `lib/`, `app/` or `e2e/` imports `FloatingBar` any more. The coordinator, for Bernardo, asked for a small follow-up that deletes it for good.

This ticket deletes the `FloatingBar` component, its stories and its tests, and the CSS only it used. The pieces the pointer menu still shares with it (`Tool`, `Group`, `Pill`, `ElementTools`, `PageTools`, `PublishTool`, `ANNOUNCE`, `STATUS`) move to `components/editor/tools.tsx`. Stories that used the bar as a host for a layer (page menu, settings popover, editor look, whole page in edit mode) are rehosted on the pointer menu or the status chip, which the live editor uses.

Core task: none, visual-only

Proof: `npm test` passes, including a `tests/site/` check that no file under `components/`, `stories/` or `tests/site/` imports or names `FloatingBar`, and that `components/editor/tools.tsx` exports the shared pieces `PointerMenu` uses. `typecheck` and `lint` pass. Every story play in the files this build touches passes on this worktree's own Storybook, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/remove-floating-bar/` show every state below.

Source of truth: `docs/direction.md` for every value.

Servers: a build may start its own Storybook from this worktree in the background on a spare port (not 6006) only while taking proof shots, and stops it after, by its own process id (Bernardo's ruling, Dec 13). The Builder does not start it; the parent session does and passes the port.

## User and core tension

Bernardo, editing a case study on /edit. The tension: the old bar's code goes for good, while the pointer menu, the status chip, the page menu and the settings popover look and behave exactly as they do now.

Promises:

- Nothing on /edit looks or behaves differently.
- The old bar is gone from the code, its stories and its tests.

## Acceptance criteria

- [ ] 1. `components/editor/FloatingBar.tsx` is gone. Its shared pieces (`Tool`, `Group`, `Pill`, `ElementTools`, `PageTools`, `PublishTool`, `ANNOUNCE`, `STATUS`, and the constants they use) live in `components/editor/tools.tsx`, unchanged in behaviour. Make the file by `git mv components/editor/FloatingBar.tsx components/editor/tools.tsx` and then deleting the bar itself from it, so the diff shows a rename and not a rewrite.
- [ ] 2. `PointerMenu.tsx` and any other kit file import those pieces from `./tools`. No file under `components/`, `stories/` or `tests/site/` imports or names `FloatingBar`, and `components/editor/types.ts` no longer mentions it.
- [ ] 3. `stories/FloatingBar.stories.tsx` is deleted, and the `tests/site/` checks that test only the bar (its Done, its morph between modes, its pinned position at the top) are deleted. Checks of the shared pieces that the bar's tests also covered are kept, aimed at the pointer menu or the shared pieces.
- [ ] 4. The stories that used the bar as a host (`stories/PageMenu.stories.tsx`, `stories/SettingsPopover.stories.tsx`, `stories/EditorLook.stories.tsx`, `stories/EditPage.stories.tsx`) use the pointer menu or the status chip in its place, as /edit does today: the page menu opens from the status chip, the settings popover hangs from the pointer menu. Each story still shows what it showed before, and its play still checks it.
- [ ] 5. CSS used only by the old bar (its fixed top position, its morph, its Done, its own shadow) is removed from `app/globals.css`. Rules the pill, the pointer menu, the status chip or the layers still use stay untouched.
- [ ] 6. The pointer menu, the status chip, the page menu and the settings popover look exactly as they do on main, in both themes, at every width.
- [ ] 7. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- page menu open
- settings popover open
- image tools
- text tools
- dark
- phone width
- longest string

## Data to cover

- Longest realistic string: the 71-character case study title in the page menu and the popover title, from `stories/fixtures.ts`.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

`stories/PointerMenu.stories.tsx`, `stories/PageMenu.stories.tsx` and `stories/SettingsPopover.stories.tsx` as they render on main (0dec6c7).

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Any change to how the pointer menu, the status chip or the layers look or behave
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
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

- `docs/atelier-status.md`, updated at wrap

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new file and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G10 Taste

G9: about 120 source lines (120 x 1.0), most of them the bar's own deleted lines. Stop and ask past 350.

Riskiest slice: criterion 4. Why riskiest: four story files lean on the bar as a host, and a rehosted story that loses its layer or its play quietly drops coverage of the page menu or the popover.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo opens the PointerMenu, PageMenu and SettingsPopover stories, light and dark, at 375 and 1280, and sees them as they were.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
