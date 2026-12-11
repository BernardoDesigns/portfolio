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
11. Kept: Cmd/Ctrl+S, autosave, ETag conflicts, WALK=1, and the font class copy into the iframe.
12. Block mode: selecting a block wires move up, move down, duplicate and delete. Replace, alt text, caption and settings stay inert until part 2.

**Split.** With text mode in, PR 2 measured 465 counted lines, past the 400 cap. Text mode moved to PR 3, stacked on PR 2.

How it came out:
- The bar sits outside the iframe and reads Puck's store with `usePuck`. Mode comes from the selection: page, or block (image for an Image) when a block is selected.
- A history step deselects afterwards (`setUi` with `recordHistory: false`, as Puck's own canvas does), so Undo stays under the pointer.
- Layer order: a conflict's choice, then what the person opened (the discard flow, the Page menu), then a publish's answer, then passive trouble the bar already flags. Esc inside a layer never leaves edit mode: it cancels or dismisses where there's a way out.
- Try again during a conflict moves focus to Keep mine, since a plain retry can't pass it.
- **Stopgaps until part 2's PageMenu:** the Page button opens a layer with Preview and Discard draft. Publish is ignored when nothing is drafted.
- **Owed by the site lane (kit):** a `canPublish` prop, so Publish can look disabled after a failed build; disabled props for Replace, Alt text, Caption, Settings and the sizes, which press to nothing for now; and a saved-at time, which the bar can't show.
- `media.e2e.ts` is `fixme` until part 2: the cover upload and the Vimeo link lived in Puck's field panel, which is gone.
- Every e2e publish goes to a throwaway study (`e2e-throwaway-*`, copied into the temp published folder only).

Size: 350 counted lines. Critic: three passes, the last a pass.

## PR 3, `feat/editor-text-mode`

13. Text mode: a caret in an inline or rich text field switches the bar to text mode. A rich text field shows the marks its schema allows (H2, H3, Bold, Italic, Link, List, Quote, Clear), wired to Tiptap commands, with pressed state from the editor. A plain inline field shows none. Done steps back one mode.
14. Link asks for the address in the bar's layer: http(s), mailto or a site path, refused in words otherwise. In a link it opens prefilled, with Remove link. With nothing selected, the address goes in as its own linked text.

**How selection state crosses the iframe:**
- The `iframe` override hands the canvas document up through a context.
- `useCaretField` listens there for selectionchange, focusin, focusout, pointerdown and keydown. A field counts while it holds both the selection and focus.
- The field's Tiptap editor hangs on its root element (`dom.editor`). A `transaction` listener re-renders the bar, so pressed marks follow the caret.
- The bar's wrapper cancels mousedown, so a mouse press keeps the caret.
- Focus moving into the bar by keyboard keeps the field it came from (`held`), so the marks stay reachable without a mouse.
- No second floating menu: Puck's action bar override renders nothing.

Fixes on the way:
- Puck's inline fields can take the selecting click without focus. A press that moves the caret into a field now focuses it.
- Esc in a field leaves it, as Done does.

The URL rules moved to the zod-free `lib/content/urls.ts`, so the editor's client code doesn't load the schema. Rich text links now also accept site paths, and an empty href still saves in a draft.

Size: 303 counted lines. Critic: three passes, the last a pass.

## Out of scope

Part 2's list: PageMenu actions, duplicating or deleting a case study, block frame, add line and picker, settings popover, replacing an image by clicking it, staying in edit mode across slugs, and saving a block's width.
