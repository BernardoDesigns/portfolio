# SPEC: Kit cleanup and the file field

## Goal

On Dec 13 Bernardo opened an image block's settings on /edit and found the browser's own file control: "Choose File", "No file chosen", and under it "Uploaded, 2560 × 1600." His words: "what is expected is if there is an image,, the file name should replacee no file chosen. Choose file is only for a new empty block, for a block that has an image selected it should say replace file". He also ruled that alt text is not required: "this is my personal portfolio so its all visual … it should not be required to publish". He asked for the kit cleanup first.

This is the site half. It does five things. It moves the shared editor types out of `FloatingBar.tsx` into `components/editor/types.ts`, so the old bar can be deleted later without breaking what the cms imports. It removes the image size plumbing that PR 110 left accepted and ignored. It adds a `FileField` kit piece for the settings popover that names the current file and says "Choose file" or "Replace file". It drops any required marking on alt text from the kit. And it fixes the drop strip label fixture, which names three columns in a 2-column strip. The cms half swaps `FileField` into `lib/puck/media-fields.tsx`, repoints its type imports, and drops alt text from the publish checks.

Core task: none, visual-only

Proof: `npm test` passes, including `tests/site/` checks that `FileField` says "Choose file" with no file and "Replace file" with one, shows the file name or "No image yet", keeps a real `input[type=file]` carrying the `data-*` props it was given, and calls `onPick` with the chosen file; that `components/editor/types.ts` exports every type the cms imports today and `FloatingBar.tsx` still exports them; and that nothing in the kit exports `ImageSize` or takes a `size` prop. Every story play passes on this worktree's Storybook, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/kit-cleanup-file-field/` show every state below.

Source of truth: `docs/direction.md` for every value.

Servers: the Builder never starts Storybook or any other server. A Storybook from this worktree may be answering on localhost:6007; check its process's working directory is this worktree before rendering. If nothing answers, hand the owner the command.

## User and core tension

Bernardo, swapping an image on /edit. The tension: the field has to read as his editor (the same two colours, mono, the boxed row the popover already uses) and say plainly what is there and what a press does, while it stays a real file input that the cms gate tests and the keyboard can reach.

Promises:

- The field says which file is there and what a press does.
- Nothing the cms imports today stops compiling.
- Alt text is never marked as required.

## Acceptance criteria

- [ ] 1. `components/editor/types.ts` holds the editor's shared types: `BarMode`, `SaveStatus`, `Device`, `Mark`, `BarAction` and `ElementToolsProps`. `PointerMenu.tsx` imports its types from it. `FloatingBar.tsx` imports them from it and re-exports each one under the same name, so `lib/puck/chrome.tsx`, `lib/puck/text-mode.tsx` and `lib/edit/bar-state.ts` compile unchanged. `FloatingBar`, its stories and its tests stay; deleting them is a later PR.
- [ ] 2. The kit no longer exports `ImageSize`, `BarAction` no longer holds `"inline"`, `"wide"` or `"full"`, and neither `FloatingBar` nor `PointerMenu` nor `ElementTools` takes a `size` prop. Stories and `tests/site/` stop passing one. `lib/content/layout.ts` keeps its own `ImageSize`, untouched.
- [ ] 3. `components/editor/FileField.tsx` exports `FileField` with these props: `label` (the field's name, as "Image"), `hasFile` (boolean), `fileName?` (the current file's name), `accept` (the input's accept list), `onPick(file: File)`, `status?` (a line of text), `statusIsError?` (boolean), and any `data-*` attribute, which lands on the real input.
- [ ] 4. Look: the label above, then one boxed row the width of the popover, the same box as today's file control (a 1px Poured grey rule, 2px corners, at least 44px high, JetBrains Mono at the popover's size). Its left cell is the action, "Choose file" when `hasFile` is false and "Replace file" when it is true, with a 1px rule on its right. Its right cell shows `fileName`, or "No image yet" when there is none. Hover on the row fills the action cell Poured grey with Ink type, as the file button does today. No other colour, no red or green, no portal, no transition.
- [ ] 5. A long file name stays on one line and is cut at its end with an ellipsis inside the right cell. The row and the popover never grow wider for it.
- [ ] 6. A real `input[type=file]` stays in the DOM, takes keyboard focus by Tab, and opens the file dialog on Enter or Space. Its accessible name is the label and then the action ("Image Replace file"), and it is described by the file name. With focus on it, the row shows the editor's focus ring. A press anywhere on the row opens the file dialog.
- [ ] 7. Choosing a file calls `onPick` once with that file, and the input is cleared after, so choosing the same file again still calls it.
- [ ] 8. `status`, when given, shows in a `role="status"` line under the row ("Uploading…", "Uploaded, 2560 × 1600.", an error in words). With no `status` the line is there and empty, and takes no room. A `statusIsError` prop (boolean) marks the status as an error: the line then shows the editor's existing Ink error icon beside the words, as every editor error does; the cms sets it on a failed upload. Bernardo's ruling, Dec 13, 1:40 PM ET.
- [ ] 9. The `UploadFields` story in `stories/SettingsPopover.stories.tsx` uses `FileField` in place of the bare file input, and its alt text hint no longer says "Needed to publish". Nothing in `components/` or `stories/` marks alt text required or says it is needed to publish. The Alt text control in the image tools stays, as an optional control.
- [ ] 10. An Image block with empty alt text still renders `alt=""` on its `img`.
- [ ] 11. The drop strip's longest label in `stories/fixtures.ts` is "Columns 11 to 12", which a 2-column strip at the right edge says, and the comment above it and the CanvasGrid story's comment say so. `docs/specs/drag-beside-kit.md` names the same label.
- [ ] 12. The PR body lists, under "For the cms window": the `FileField` props table as built, the move of the type imports to `components/editor/types.ts`, the removal of `size` and the size actions, and that alt text is optional on the kit side.
- [ ] 13. `typecheck`, `lint` and `test` pass.

## States to cover

- default (no file)
- has file
- uploading
- uploaded
- error
- hover
- focus
- longest string
- in the popover
- dark
- phone width

## Data to cover

- Longest realistic string: a file name of 80 characters, as an export from Figma names it (`Casetext CARA – research results, desktop, light mode, final v3 (2560×1600)@2x.png`).
- Short name: `hero.png`.
- Error: "Couldn't upload: That file is too big for the server to take. Try a smaller export."
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

`stories/SettingsPopover.stories.tsx` `UploadFields` as it renders today on main, and the CanvasGrid drop strip stories.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Deleting FloatingBar, its stories or its tests: a later PR, after the cms repoints its imports
- Moving the shared tool components (`Tool`, `Group`, `Pill`, `ElementTools`, `PageTools`, `PublishTool`) out of `FloatingBar.tsx`: same later PR
- Middle truncation of file names
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. `lib/puck/media-fields.tsx`, the schema and the publish checks are the cms half.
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

- `docs/specs/drag-beside-kit.md`, for the one label in criterion 11
- `docs/direction.md`, to add one place to the Poured grey palette line: "the file field's 1px divider and its action cell's fill under the pointer" (Bernardo's ruling, Dec 13, 1:40 PM ET)
- `docs/atelier-status.md`, updated at wrap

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
- G10 Taste

G9: about 110 source lines (110 x 1.0). Stop and ask past 350.

Riskiest slice: criterion 6. Why riskiest: the real input has to stay focusable and reachable by the cms gate tests while the row is drawn by other elements, and a hidden input that loses focus or its name breaks keyboard use and the e2e at once.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo opens the FileField stories and the popover's UploadFields, light and dark, at 375 and 1280, Tabs to the field and presses Enter: the file dialog opens, and the row reads "Replace file" beside the file's name.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
