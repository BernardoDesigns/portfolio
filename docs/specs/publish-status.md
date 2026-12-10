# C9: Publish status

cms lane. Light ceremony: unit tests, one gate e2e, a code-only Critic, no screenshots. Follows `docs/specs/publish.md` (C8).

## Scope

1. **Build status.** After a publish the editor follows the production build of the publish commit, from "Published. Building…" to "Published. Live." with a link to the public page.
   - **Source: Vercel's GitHub commit status, read through the publish App.** Vercel's GitHub integration posts a `Vercel` status on every commit it deploys: `pending`, then `success`, or `failure`/`error`. A push to main is the Production deploy. No status yet means it hasn't started: building.
   - Why not the Vercel API: it needs a new secret, and a Vercel token can't be narrowed to one project or to read-only. The App already holds a key, and its token for this is narrowed to one repo and **Commit statuses: read** alone, cached like the Contents-read one. No Contents token reads statuses, and no statuses token reads contents.
   - One-time setup: the App gets "Commit statuses: Read" and the installation accepts it. Until then the token exchange is refused, and the editor says the build can't be checked.
   - `PublishedStore.commit` also returns the commit sha; `PublishedStore.build(commit)` answers `building | live | failed`. The fs fake answers `live` (nothing builds locally).
   - `buildStatus(commit)` is a server action behind the session check.
2. **Polling** (`lib/edit/build-poll.ts`). Every 5 s, for up to 5 minutes, then "Still building. Check back later." No asking while the tab is hidden; showing it asks at once (and once more if the 5 minutes ran out meanwhile). Three failed asks in a row stop it: "The build can't be checked from here. Vercel shows how it went." A failed build: "The build failed, so the site still shows the previous version. The commit is in GitHub; Vercel says why." Words only, no color.
   - An edit after a publish keeps the publish line (its build is still worth following); a new publish replaces it and its poll.
   - "Open the live page" goes to `https://$VERCEL_PROJECT_PRODUCTION_URL/work/<slug>` (a Vercel system variable, set on previews too), or `/work/<slug>` locally.
3. **Carries.**
   - `/media/` problem lines name their block: `content[3] Image img-2: /media/… isn't an image uploaded to this case study…`, `root: …` for the cover and OG image.
   - A draft delete that fails after the commit is said: "Published, but the draft couldn't be deleted, so it still counts as unpublished changes." The tab keeps that draft's etag and saves over it at once, unchanged, with the new `baseSha` (`autosave.restamp()`), so publishing again doesn't conflict with itself.
   - Only the status context exactly `Vercel` counts: a second linked project would post `Vercel – <project>`, and its build isn't this one's. A canceled build reads as failed ("failed or was canceled").
   - `adapter.test.ts` read the clinic sample's header words as pinned strings; a real publish (the C8b hand check) rewrote them and turned main red. It now reads them from the file.

## Tests

- `lib/edit/__tests__/build-poll.test.ts`: 5 s asks until live; failed in words; slow after 5 minutes; hidden tabs don't ask, shown ones ask at once; a last ask after the deadline; three failures stop it; stop ends it.
- `lib/stores/__tests__/commit.test.ts`: the commit sha is returned; `build` maps Vercel's states, reads with the statuses token, refuses a non-sha before any call; the App asks for statuses alone.
- `lib/edit/__tests__/actions.test.ts`: publish returns the commit, `buildStatus` answers and refuses without a session, `draftLeft` when the delete fails.
- `lib/content/__tests__/publish-checks.test.ts`: foreign media lines name `root` and the block.
- **Gate e2e** (`editor.e2e.ts`, second test): sign in, a stale tab opens, type inline into the heading (contentEditable), "Saved at", reload keeps it, publish, "Published. Building…", "Published", then Live with the link; the stale tab's publish reads "The published version changed since you started."
- **Real App:** on the PR's preview, by hand: publish a word, watch Building turn Live.

## Size

181 counted lines added, 40 removed, after one round of Critic fixes (170 before). Tests, this spec and e2e are left out.

## Out of scope

Styling the lines (site, S11). A webhook instead of polling. Rollback.
