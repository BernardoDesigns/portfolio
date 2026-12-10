# C5: Puck editor on /edit

cms lane. Light ceremony: unit tests for the load path, one e2e, a code-only Critic, no screenshots (the chrome is bare; site styles it in S9/S10).

## Scope

1. **`/edit` lists case studies.** Every published slug, plus drafts that were never published, each linking to `/edit/work/[slug]`. A slug with a draft is marked "(draft)". Sign-out stays on this page.
2. **`/edit/work/[slug]` mounts Puck 0.24.2** with `lib/puck/config`. It loads the draft if there is one, else the published page, through the C3 stores (`STORE=fs` locally). A bad slug, or one with neither, is a 404. A draft that no longer parses falls back to the published page with a line saying so. With nothing published it's an error, not a 404 that would hide the draft. No saving: edits live in Puck's memory until C6, and the page says "Not saved yet" above the editor. Puck's Publish button is overridden away, so nothing on screen claims to save.
3. **The gate.** Proxy redirects signed-out visitors first. `listForEditing` and `loadForEditing` (in `lib/edit/load.ts`) check the session themselves before reading anything, the same way actions do. C5 adds no Server Actions; C6's save will be one and falls under the C4 re-check test.
4. **Inline editing.** Puck 0.24 supports `contentEditable: true` on `text`, `textarea`, `richtext` and `custom` fields (0.24.0 also exposes `InlineTextField`). On the canvas:
   - SectionHeading `eyebrow` and `title`, Quote `text`, and the header's `title`, `client` and `role`.
   - Side panel only: Quote `attribution` and `role`, because Quote trims and joins them, and an inline field hands the render an element instead of a string. Making them inline means changing `components/blocks/Quote.tsx`, which is the site lane's.
   - Not yet: RichText's body and the header summary. Both are Tiptap JSON, and Puck's `richtext` field reads and writes HTML (`editor.getHTML()`). Converting at the edge belongs with saving (C6), where the round trip can be tested against the schema.
5. **The iframe.** It's on by default, so the page's styles can't leak into the canvas. The fonts are next/font CSS variables set by a class on `<html>`, which Puck doesn't copy into its iframe, so an `iframe` override copies the host's `<html>` classes across. With `WALK=1` the iframe is off, because the walker can't reach into frames.
6. **Imports.** `@puckeditor/core` may be imported by `lib/puck/adapter.ts` (the RSC render) and `lib/puck/editor.tsx` (the client mount), and by nothing else. The postbuild check still proves no editor JS reaches `/work`.

## Tests

- `lib/edit/__tests__/load.test.ts`: published when there's no draft, draft over published, a draft-only slug, 404 for unknown and bad slugs, signed out redirected before any read, and the list merging both stores.
- `e2e/gate/editor.e2e.ts` (runs with `npm run e2e:gate`, and in CI through `gate-e2e.yml`): sign in, open a case study from the list, check the font classes reach the iframe, type into a heading on the canvas, see the new text on the canvas and in the side panel, and reload to get the published text back.

## Out of scope

Saving and drafts (C6), rich text editing, media pickers, styling the editor chrome (site).

## Size

Estimate about 155 counted lines × 1.0. Tests, the spec, e2e and the lockfile don't count. Stop 350, cap 400. Actual: 158 (163 with the `.env.example` comments). The Critic's notes added the unreadable-draft fallback (about 12).
