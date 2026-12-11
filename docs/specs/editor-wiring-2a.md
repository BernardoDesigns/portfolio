# W2a: page menu wiring

The bar's Page button opens the kit's PageMenu. Behind it, the editor can make, copy and delete studies, and the /edit list is how Bernardo moves between them.

## Split

The ticket runs past 400 counted lines, so it ships as two PRs, the second stacked on the first:

- **PR A, `feat/study-actions`:** the server side, plus the /edit list and its New button.
- **PR B, `feat/page-menu`:** PageMenu in the layer slot, its items wired, exit and re-entry, and the full e2e lifecycle.

## PR A, `feat/study-actions`

1. Slugs (`lib/edit/slugs.ts`):
   - lowercase ASCII words joined by hyphens, at most 60 characters
   - never a reserved path (new, edit, api, media, work, sign-in, preview, settings, history)
   - never a slug a published study or a draft already has: `-2`, `-3` and so on
   - every new draft saves with `ifAbsent`, so two at once can't land on one slug
2. `createStudy(title)`: a hidden draft with the header fields and one empty text block. Nothing touches GitHub until Publish.
3. `duplicateStudy(slug)`:
   - copies the draft if there is one, else the published page, to `<slug>-copy`, then `-copy-2` and so on
   - the copy is a hidden draft titled "Copy of …", with no `baseSha`
   - its images go to the new slug: from draft storage, or from `public/media/<slug>/` (`PublishedStore.readMedia`)
   - every image is read before anything is written; a missing one copies nothing and says which
   - nothing is published
4. `deleteStudy(slug, baseSha)`:
   - **published:** one commit removes the JSON and `public/media/<slug>/` (`PublishedStore.remove`). It's guarded like publish: a sha other than the one the draft began from answers `changed`, and the layer offers Delete anyway, which removes the file as it is now (as Overwrite does for publish). Reloading can't clear that, because the draft keeps its `baseSha`. Then the draft goes.
   - **never published:** the draft goes.
   - then its uploads (`MediaStore.clear`)
   - the commit goes first, so a failure there changes nothing. A draft that won't delete after the commit says so, and deleting again clears it.
   - leftover private images are only logged
5. Samples: the editor refuses to delete or publish over the two samples the tests read (`sample-clinic-scheduling`, `sample-field-notes`), and never gives a new study one of those slugs. Any other slug starting with `sample-`, a sample's copy included, is an ordinary study. The action tests moved to their own copy (`test-field-notes`).
   - A published file that can't be read answers in words. It lists by its slug, so the list still loads.
6. `/edit` lists each study as it would open:
   - title, slug, Hidden, and Draft / Unpublished changes / Published
   - each row is a full-load link to its editor
   - a New case study form (title, button) makes the draft and opens it

GitHub: `land()` holds the head, check, tree, commit and fast-forward loop, shared by publish and remove.

## PR B, `feat/page-menu`

1. Page opens the kit's PageMenu in the bar's layer slot, one layer at a time. Esc closes it and stays in edit mode, and each item closes it.
   - **Duplicate case study:** saves what's on screen first, as Publish does, copies it, and opens the copy. Unsaved changes stop it in words.
   - **History** and **Settings:** one plain line each, with Done. Esc dismisses.
     - History: "Undo and redo cover this session. Past versions come after launch."
     - Settings: "Slug, hidden and order move here in the next step."
   - **All case studies:** saves, then goes to `/edit`.
   - **Exit edit mode:** saves, then goes to the public page, or home (`/`) when the study is hidden or unpublished. That's /edit's public side, so the exit never lands on a 404. The session stays signed in, so the shortcut on any public study goes straight into its editor.
   - **Delete:** the kit asks; `deleteStudy` acts. Autosave stops first, so no save can bring the draft back, and it starts again only if nothing was deleted.
     - On success it goes to `/edit`.
     - `changed` gives "Delete anyway" or Cancel.
     - A failure shows its words in the slot.
2. Preview and Discard draft aren't in the kit's menu yet (the user's call: keep them, and ask site to add them). They sit in a group under the menu, outside its role.
   - Forward Tab from the menu reaches them with the menu still open. Shift+Tab and Esc close it.
   - The group measures the menu to hang 8px under it, because the kit's CSS puts every layer in the same spot.
3. Never two at once: while a publish, copy or delete runs, Page doesn't open the menu, and the menu's actions refuse too. (Without that, a delete under a running publish could find no published file, delete the draft, and then the publish would land.)
   - A copy saves this study's edits made while it ran before leaving, or stays and says so.
   - Focus leaving both the menu and its group closes the menu.
4. Layer buttons take focus in an effect, not with `autoFocus`. The bar cancels mousedown, so the menu's opener is often the canvas, and the kit's `useReturnFocus` hands focus back there in its cleanup, after `autoFocus` has already run.

**Owed by the site lane (kit):**
- `canPublish`
- disabled states for Replace, Alt, Caption, Settings and the sizes
- Preview and Discard draft as PageMenu items
- a way to disable a PageMenu item, for History and Settings until they're built
- a rule for a second surface in the layer slot, or the items above, so the measuring goes

e2e: `studies.e2e.ts` runs the whole life on its own throwaway (random slug):
- new, then the menu (Esc, History, Settings, Tab to Preview, Shift+Tab out)
- duplicate, with an edit made just before it in the copy
- the list in both directions
- exit from a hidden study, then from a public one, then the shortcut hop
- delete the copy, then the throwaway: the throwaway right after an edit, still gone after autosave's wait and a reload

Deleting a published study, and its `changed` / Delete anyway answer, are proved in the unit tests, not here: a new study can't pass publish's checks without uploads.
