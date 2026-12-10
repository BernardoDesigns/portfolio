# C6b: rich text on the canvas, draft preview, discard

cms lane. Stacked on C6a (`docs/specs/drafts.md`). Light ceremony: unit tests, one e2e slice, a code-only Critic, no screenshots.

## Scope

4. **Rich text on the canvas.** RichText's body and the header summary are typed on the canvas with Puck's `richtext` field. Our content stays Tiptap JSON; Puck's field reads and writes HTML. `lib/puck/rich-text-html.ts` converts at the editor's edge, server side, with `@tiptap/html` and exactly the schema's nodes and marks:
   - Nodes: paragraph, heading 2 to 4, both list types, list item, blockquote, hard break.
   - Marks: bold, italic, code, link (href only).
   - The field is limited to the same set (no code block, rule, strike, underline or alignment).
   - **Lossless for the sample content:** every rich text doc in it comes back identical after JSON → HTML → JSON. That covers heading, both lists, blockquote, hard break and bold, plus italic, code and link in a test. No node is held back in the side panel.
   - **What does change:** HTML whitespace rules apply (runs of spaces collapse), marks come back in schema order, an empty doc becomes one empty paragraph, and every slot is normalised on save, touched or not. A link keeps only its `href`; `target`, `rel`, `class` and `title` are dropped. A relative or `#` link fails the schema's URL rule with a visible save error.
   - The save takes rich text only as HTML strings, rebuilt through Tiptap, so a stored doc always opens in the editor again. A JSON doc sent straight to the action is refused.
   - HTML the schema doesn't allow (pasted `h1`, `h5`, `pre`, `s`) becomes allowed nodes with its text kept.
   - `editorConfig` carries the richtext fields; the public `puckConfig` keeps stubs. Puck's `Render` applies a richtext field's transform too, and printed `[object Object]` for the stored JSON.
   - Cmd/Ctrl-S waits 250ms, because Puck's rich text hands over its last keystrokes up to 200ms late.
   - `@tiptap/html` and the extensions it uses are pinned as direct dependencies at 3.35.2, the version Puck already brings.
5. **Draft preview.** "Preview" in the editor opens `/api/edit/preview?slug=…`, which is signed-in only through `editorResponse()`. It turns on Draft Mode and redirects to `/work/[slug]`.
   - The page shows the saved draft only when Draft Mode is on **and** the editor session is valid. A Draft Mode cookie alone, copied or outliving a sign-out, shows the published page.
   - Proxy lets a draft-only slug through only with both cookies, and the page checks again.
   - A plain "Draft preview." line carries an "Exit preview" link (`/api/preview/exit`, open to anyone, reads nothing private). It goes back to the public page, or to `/work` for a study that isn't public.
   - Prerenders see Draft Mode off, so the published pages stay static.
6. **Discard draft.** Shown only when a draft exists (an unreadable one included: Discard is its way out). It asks once, inline and in plain words: "Delete the draft? You'll be back at the published version, or at the list if this was never published. This can't be undone."
   - "Delete draft" stops autosave first, so no pending save can bring the draft back, and waits for a save already on its way, so the delete doesn't conflict with this tab's own save. It reads "Deleting the draft…" meanwhile. Then it runs `discardDraft`. That re-checks the session and deletes the draft only if it's still the one this tab last saw (`ifMatch`).
   - On success the browser does a full load of the published editor (or the list), so no stale editor state survives.
   - A newer draft from another tab isn't deleted: the line says so and offers "Load the newer draft". A failed request says so in words. Either way nothing was deleted, so autosave turns back on.

## Tests

- `lib/puck/__tests__/rich-text-html.test.ts`: the round trip on every sample doc, the extra marks, a link's extra attributes dropped, a `javascript:` link dropped with its text kept, and disallowed HTML normalised into schema-valid output.
- `lib/edit/__tests__/actions.test.ts`: rich text saved back as JSON, and a JSON doc sent straight in refused. Discard: deletes and returns the published editor, returns the list when unpublished, leaves another tab's newer draft alone, refused signed out.
- `e2e/gate/editor.e2e.ts` adds:
  - Rich text typed on the canvas, saved with Cmd/Ctrl-S from inside the iframe, and there after reload.
  - Preview shows the draft with the "Draft preview." line, and Exit preview goes back to published.
  - A signed-out browser holding the copied Draft Mode cookie sees only the published page.
  - Discard right after an edit: the published editor opens fresh, the button is gone, and 3s later (past the autosave delay) a reload still opens from the published page.
- Not covered, and not regressed: a draft-only slug through proxy with one cookie, and the preview's metadata title.

## Out of scope

Publishing (C8), media pickers, styling the preview line and editor chrome (site).

## Size

294 counted lines, with tests, the spec, e2e and the lockfile left out (212 before the Critic's fixes). 13 of them are the `package.json` pins. Under the 350 stop.
