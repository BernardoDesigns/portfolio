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

Written when PR B is.
