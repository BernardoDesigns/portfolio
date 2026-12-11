# W1: chromeless editor wiring, part 1

cms lane. Light ceremony: this spec, unit tests and e2e as proof, a code-only Critic, re-run after fixes. Sketches 1 to 3 in `~/LocalDev/plans/portfolio-editor-sketches/` set the behavior. The kit (`components/editor/SignInDialog.tsx`, `FloatingBar.tsx`) is site's and is used as it is.

The page is the editor, plus one floating bar. No Puck sidebars, tabs, header or field panel.

## PR 1, `feat/edit-shortcut`

1. **⌘⇧E** (Ctrl+Shift+E off a Mac, no Alt) on any page outside `/edit` opens edit mode for it. `/work/<slug>` goes to `/edit/work/<slug>`, anything else to `/edit`. The listener is `lib/shortcut/edit-shortcut.tsx`. It imports React only (a test reads its imports), and it is mounted in the **root** layout, not `app/(site)`. A hidden study shows Next's default 404, and only the root layout wraps that. Bernardo's call, a lane exception: one mount line and its import in `app/layout.tsx`.
2. **The bundle check names it.** `lib/checks/check-public-bundles.ts` now reads home, `/work`, `/work/[slug]` and `/_not-found`. Each must ship the listener, and none may ship `@puckeditor`, `@tiptap`, `lib/puck/`, `lib/edit/` or `components/editor/`.
3. **Sign in over the page.**
   - Proxy sends a signed-out `/edit*` request to `/edit/sign-in?next=<path>`.
   - `safeNext` keeps only `/edit` or a path under it made of slug words. Anything else, and the sign-in page itself, becomes `/edit`. The page checks it, and so does the `signIn` action, since anyone can post any value.
   - The page shows the kit's `SignInDialog` on the existing action: the waiting state, "That password didn't work." and the existing slow-down.
   - Behind the dialog it draws the study with the public renderer, only when `getPublicCaseStudy` finds it. A hidden, unpublished or unknown slug gets an empty `<main>` on the plain ground.
   - A live session skips the dialog and goes straight to `next`.
4. **Esc or the backdrop** go to `/work/<slug>` when it's public, otherwise home. The typed password is dropped. A right password lands on `next`.
5. **Hidden studies.** Signed in, ⌘⇧E on a hidden study's 404 opens its editor. The proxy's public 404 is unchanged.
6. **⌘⇧E in the editor** (window and canvas iframe) waits out rich text's late keystrokes, saves, then goes to the public page, or to `/edit` when the study isn't public. If the save fails, the editor stays and the status line says why.

Tests:
- `lib/edit/__tests__/sign-in.test.ts`: `safeNext`, and the privacy cases. Hidden, unknown, edit home, no next and a next outside `/edit` all draw nothing.
- `lib/shortcut/__tests__/`: the path map, the key on and off a Mac, and imports React only.
- Bundle check tests.
- `signIn` honors and sanitizes `next`.
- Proxy carries `next`.
- `e2e/gate/shortcut.e2e.ts`: public study, home and backdrop, hidden study signed out (empty `<main>`, no title anywhere in the HTML) and signed in. `gate.e2e.ts` moves to the dialog.

Size: 172 counted lines, 150 before the Critic's fixes. Stop 350, cap 400.

Critic fixes:
- **e2e:** waits for the listener's `data-edit-key` marker, since a page can finish loading before it hydrates.
- **Exit:** saves twice, and ignores the key mid-publish or mid-discard.
- **History:** Esc and sign-in replace their history entry, so Back never reopens the dialog. The shortcut itself still pushes one, so Back returns to the page you came from.
- **Bundle check:** the regex is anchored to this repo's own files.
- **Key:** `event.code` covers non-Latin layouts.
- **Order:** the sign-in page checks the session before it reads any content.

Known: Esc from a dialog opened on `/work` or on a 404 goes home, as the ticket allows.

## PR 2, `feat/chromeless-editor`

7. Puck renders through composition, so only the canvas shows. No header, sidebars, tabs or field panel, and the bare status paragraphs go. The canvas keeps the public layout.
8. `FloatingBar` in page mode:
   - Phone, tablet and desktop set Puck's viewport.
   - Undo and redo call Puck's history, and are disabled by its state.
   - Publish runs `runPublish`.
9. Save status maps onto the bar: saved, saving, unpublished, live, error. Retry saves. Live comes from the build poll.
10. One layer at a time in the bar's child slot, with today's wording:
    - draft conflict
    - publish problems
    - the published version changed
    - a publish failure
    - the discard confirm
    - the unreadable draft notice
11. Text mode: a caret in an inline or rich text field shows only the marks that field allows. The marks are wired to Tiptap commands, and their pressed state comes from the editor. Done returns to page mode.
12. Kept: Cmd/Ctrl+S, autosave, ETag conflicts, WALK=1, and the font class copy into the iframe.
13. Block mode: selecting a block wires move up, move down, duplicate and delete. Replace, alt text, caption and settings stay disabled until part 2.

## Out of scope

Part 2's list: PageMenu actions, duplicating or deleting a case study, block frame, add line and picker, settings popover, replacing an image by clicking it, staying in edit mode across slugs, and saving a block's width.
