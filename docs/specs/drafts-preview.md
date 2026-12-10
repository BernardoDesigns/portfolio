# C6b: rich text on the canvas, draft preview, discard

cms lane. Stacked on C6a (`docs/specs/drafts.md`). Light ceremony: unit tests, one e2e slice, a code-only Critic, no screenshots.

## Scope

4. **Rich text on the canvas.** RichText's body and the header summary are typed on the canvas with Puck's `richtext` field. Our content stays Tiptap JSON; Puck's field reads and writes HTML. `lib/puck/rich-text-html.ts` converts at the editor's edge, server side, with `@tiptap/html` and exactly the schema's nodes and marks:
   - Nodes: paragraph, heading 2 to 4, both list types, list item, blockquote, hard break.
   - Marks: bold, italic, code, link (href only).
   - The field is limited to the same set (no code block, rule, strike, underline or alignment).
   - **Lossless:** every rich text doc in the sample content comes back identical after JSON → HTML → JSON. That covers heading, both lists, blockquote, hard break and bold, plus italic, code and link in a test. No node is held back in the side panel.
   - HTML the schema doesn't allow (pasted `h1`, `h5`, `pre`, `s`) becomes allowed nodes with its text kept.
   - `editorConfig` carries the richtext fields; the public `puckConfig` keeps stubs. Puck's `Render` applies a richtext field's transform too, and printed `[object Object]` for the stored JSON.
   - Cmd/Ctrl-S waits 250ms, because Puck's rich text hands over its last keystrokes up to 200ms late.
   - `@tiptap/html` and the extensions it uses are pinned as direct dependencies at 3.35.2, the version Puck already brings.
5. **Draft preview.** "Preview" in the editor opens `/api/edit/preview?slug=…`, which is signed-in only through `editorResponse()`. It turns on Draft Mode and redirects to `/work/[slug]`.
   - The page shows the saved draft only when Draft Mode is on **and** the editor session is valid. A Draft Mode cookie alone, copied or outliving a sign-out, shows the published page.
   - Proxy lets a draft-only slug through only with both cookies, and the page checks again.
   - A plain "Draft preview." line carries an "Exit preview" link (`/api/preview/exit`, open to anyone, reads nothing).
   - Prerenders see Draft Mode off, so the published pages stay static.
6. **Discard draft.** "Discard draft" asks once, inline and in plain words: "Delete the draft and reopen the published version? This can't be undone." "Delete draft" runs `discardDraft`, which re-checks the session, deletes the draft, and reopens the published page (or the list, for a study that was never published).

## Tests

- `lib/puck/__tests__/rich-text-html.test.ts`: the round trip on every sample doc, the extra marks, and disallowed HTML normalised into schema-valid output.
- `lib/edit/__tests__/actions.test.ts`: rich text saved back as JSON, and discard (deletes and reopens, goes to the list when unpublished, refused signed out).
- `e2e/gate/editor.e2e.ts` adds:
  - Rich text typed on the canvas, saved with Cmd/Ctrl-S from inside the iframe, and there after reload.
  - Preview shows the draft with the "Draft preview." line, and Exit preview goes back to published.
  - A signed-out browser holding the copied Draft Mode cookie sees only the published page.

## Out of scope

Publishing (C8), media pickers, styling the preview line and editor chrome (site).

## Size

212 counted lines, with tests, the spec, e2e and the lockfile left out. 13 of them are the `package.json` pins. Under the 350 stop.
