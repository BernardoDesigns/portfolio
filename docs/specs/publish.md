# C8: Publish

cms lane. Light ceremony: unit tests, one gate e2e slice, a code-only Critic, no screenshots. Read with `docs/cms/02-build-plan.md` § "Publish"; this differs where noted.

Split on size (estimate ~330 counted lines; C7a ran +22% after Critic fixes, which lands at the 400 cap):

- **C8a** (this PR): publish checks, header status, the `getStores` split, `baseSha` carried with drafts.
- **C8b** (stacked): GitHub App token, the atomic commit with the media copy, the conflict choice, deleting the draft after.

## C8a scope

1. **Publish checks** (`lib/content/publish-checks.ts`), stricter than a save:
   - The full publish schema: alt text on every image, a title, every media slot filled, no empty links. An empty link at this bar reads "is an empty link", not "must be an http… URL".
   - Then every Video's `vimeoUrl` must still resolve through the C7b lookup (`lookupVimeo`, the code behind `/api/edit/vimeo`, cached the same way). Videos in zones count.
   - The answer is one line per problem, each naming its block the way save errors do: `content[3] Image img-2: image.alt is required`, `content[5] Video v-1: vimeoUrl: No public Vimeo video has that link…`. Unstyled; site styles the list in S11.
   - A passing check returns the doc to commit, without `baseSha`.
   - The build plan's "embeds on allowlist" check has no block to check yet (there's no Embed block).
2. **Publish button, C8a half.** Shown while a draft exists. It waits out Puck's late rich text keystrokes (250 ms, as Cmd/Ctrl-S), waits for a save already in flight, saves the rest, then pauses autosave while `checkPublish(slug, etag)` runs on the stored draft, so the tab's own timer can't move the etag mid-check:
   - every check passes: "Ready to publish: every check passed. Committing arrives with C8b." (C8b replaces this with the commit)
   - problems: "Can't publish yet. Fix these first:" and the list
   - the stored draft isn't the one this tab saved, or is gone: a conflict, with "Load the newer draft"
   - the stored draft can't be read: a problem line saying so (edit to save over it with Keep mine, or discard). Not a conflict: a reload would only reopen the published page.
   - unsaved changes left after the save: "The latest changes aren't saved yet, so nothing was checked."
   - Any edit clears a finished answer, so "Ready" never sits above a draft that has changed since.
   - The button sits outside the `role="status"` region; only the answer is announced.
3. **Header status:** "Published" when there's no draft, "Unpublished changes" when there is one (readable or not, including a study never published).
4. **`getStores` split** (carry from C3). `getPublishedStore` needs GitHub variables only; `getDraftStores` (drafts, media) needs Blob only. `getStores` is both, for the editor, and still names every missing variable at once. The public draft preview and the media routes use `getDraftStores`. Blob is connected to Preview and Development only, so on Production a draft read fails up front with "Drafts live on Preview deployments, not Production." Public pages read the repo at build and touch neither.
5. **`baseSha` on drafts.** An optional top-level `baseSha` (40 hex) in the draft schema; the publish schema refuses one, so it can never reach a published file. Types follow: `CaseStudy` has no `baseSha`, `DraftDoc` adds it. C8b commits the `doc` a passing check returns, never `draft.doc`.
   - `loadForEditing` hands the editor a `baseSha`: the draft's own, the published file's sha when opened from the published page, null when never published.
   - The editor sends it with every save; null stores none.
   - A draft saved before C8a has none. C8b will treat that as "changed since you started" when the study is published, so Overwrite is one click away. Not guessing a sha keeps the check honest.

## C8b scope (next)

- **Auth:** a GitHub App on `BernardoDesigns/portfolio` only, Contents read & write (Metadata read-only is forced by GitHub), no webhook. `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY` on Preview + Development now, Production at launch. An installation token is minted per publish. Published reads switch to the App too, and `GITHUB_TOKEN` goes.
- **Conflict:** the draft's `baseSha` against the file's current sha on main. If they differ: "The published version changed since you started", with Overwrite and Reload. Reload deletes the draft, after a confirm saying the edits will be lost, and opens the published version.
- **Commit:** one commit to main through the git data API, message `publish: <slug>`, containing `content/case-studies/<slug>.json` and every `/media/<slug>/*` file the doc references, copied from private Blob to `public/media/<slug>/` (the C7a plan). No ruleset, so no bypass.
- **After:** delete the Blob draft, take the new sha as `baseSha`, status line "Published. Building…" (C9 adds live polling).
- **Tests:** GitHub faked (an in-memory git data API, and an fs commit under `STORE=fs`): checks fail, baseSha conflict, media copied, draft deleted. Gate e2e: edit, publish against the fake, see "Published".

## C8a tests

- `lib/content/__tests__/publish-checks.test.ts`: a sample with a video passes and loses its `baseSha`; title, alt and an empty link each name their block; a video the fake doesn't know is refused, naming the block.
- `lib/edit/__tests__/actions.test.ts`: `baseSha` kept with the draft, none for never published, a bad one refused; `checkPublish` passes, lists problems, is a conflict on a moved or missing draft, refuses without a session.
- `lib/edit/__tests__/load.test.ts`: `baseSha` from the published page, from the draft, null for a draft without one.
- `lib/stores/__tests__/select.test.ts`: published reads with GitHub alone (Production, no Blob); draft stores refused there with the words; each half asks only for its own variables.
- `lib/media/__tests__/vimeo.test.ts`: the import guard now allows the publish checks, and pins that only the editor's actions import those.
- `e2e/gate/editor.e2e.ts`: "Published" with no Publish button on open; "Unpublished changes" after a save; Publish says ready; "Published" again after discard.

## Size

C8a: 200 counted lines after two rounds of Critic fixes, 160 before (estimate ~130). Tests, this spec and e2e are left out.

## Out of scope

The commit and everything after it (C8b). Live build polling (C9). Styling the status, button and list (site, S11). Embed allowlist checks (no Embed block yet).
