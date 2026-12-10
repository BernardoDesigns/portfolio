# C6a: drafts (save, conflict, forgiving drafts)

cms lane. Light ceremony: unit tests, one e2e slice, a code-only Critic, no screenshots (the status line and conflict buttons are bare; site styles them in S9 to S11).

C6 is split in two stacked PRs to stay under the size cap. This one is items 1 to 3. C6b (`docs/specs/drafts-preview.md`) adds rich text on the canvas, Draft Mode preview and discard.

## Scope

1. **Save.** The editor saves the draft through `DraftStore` (Blob on Vercel, fs locally) with the etag from load. The first save of a study with no draft is `ifAbsent`, so two tabs starting the same draft can't both win.
   - Autosave runs 2s after the last change. Cmd/Ctrl-S saves now, including from inside Puck's iframe.
   - One save runs at a time. A change made during a save gets its own save after it, and nothing is sent when nothing changed.
   - The "Not saved yet" line becomes a plain status line, in words: "No changes yet. Opened from the draft/published page.", "Not saved yet." (said once per batch of edits, and again when edits landed during a save), "Saving…", "Saved at hh:mm." or "Couldn't save: <why>".
   - A rejected save can't tell a dropped network from an ended session (production hides the message), so the words name both and keep the changes in the tab. A failed save doesn't retry on a timer; the next edit or Cmd/Ctrl-S tries again.
   - Puck's Publish button stays hidden: saving is automatic, and publishing is C8.
2. **Conflict.** A save whose etag no longer matches doesn't overwrite. The line says "The stored draft changed since this page opened, maybe in another tab. Nothing was overwritten." (it also covers an unreadable draft that was opened as published), with two buttons: "Load the newer draft" (reloads) and "Keep mine" (saves with no precondition). Autosave pauses until one is picked. If "Keep mine" fails, the error shows and both buttons stay. There's no dialog styling.
3. **Forgiving drafts.** At the draft bar an empty `""` passes for:
   - image `src`, the Video poster `src`, `vimeoUrl` and `videoId`
   - a rich text link's `href`
   
   Anything else in those fields still fails, with the same message as before. Publish (C8) keeps the strict rule.

The save is a Server Action (`lib/edit/actions.ts#saveDraft`) whose first line is `await requireEditor()`. The C4 re-check test finds it on its own.

## Tests

- `lib/edit/__tests__/actions.test.ts`:
  - Signed out refused, with nothing written.
  - First save, then save on with the returned etag. A stale etag gets a conflict and no overwrite.
  - A first save conflicts when a draft appeared meanwhile, and force overwrites.
  - Schema errors come back as words. A bad slug is refused.
- `lib/edit/__tests__/autosave.test.ts`:
  - The 2s debounce, save-now, the etag carried forward, no-op when unchanged.
  - Pause after a conflict until forced.
  - The error words, and a change during a save getting its own save.
- `lib/content/__tests__/content.test.ts`: emptied media and links save as a draft, still fail publish naming each field, and a bad value still fails the draft.
- `e2e/gate/editor.e2e.ts`:
  - Type, then nothing saves at once, then autosave lands.
  - Reload shows the saved text.
  - A second tab saves first. This tab's Cmd/Ctrl-S hits the conflict, and "Load the newer draft" shows the other tab's text.
  - The public page still shows the published text.
  - The run uses a fresh drafts folder outside the repo.

## Out of scope

Rich text on the canvas, preview and discard (C6b). Publishing (C8). Media pickers.

## Size

Estimated with C6 as a whole: about 300 counted lines × 1.0. The whole came to 436, over the 400 cap, so it was split as proposed. C6a: 295 counted lines (242 before the Critic's fixes). C6b: 294 (212 before).
