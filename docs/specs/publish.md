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
4. **`getStores` split** (carry from C3). `getPublishedStore` needs GitHub variables only; `getDraftStores` (drafts, media) needs Blob only. `getStores` is both, for the editor, and still names every missing variable at once. The public draft preview and the media routes use `getDraftStores`. Blob is connected to Production, Preview and Development (amended Dec 11: the editor opens on the live site), so a draft read fails up front only when the Blob variables are missing, and the error names them. Public pages read the repo at build and touch neither.
5. **`baseSha` on drafts.** An optional top-level `baseSha` (40 hex) in the draft schema; the publish schema refuses one, so it can never reach a published file. Types follow: `CaseStudy` has no `baseSha`, `DraftDoc` adds it. C8b commits the `doc` a passing check returns, never `draft.doc`.
   - `loadForEditing` hands the editor a `baseSha`: the draft's own, the published file's sha when opened from the published page, null when never published.
   - The editor sends it with every save; null stores none.
   - A draft saved before C8a has none. C8b will treat that as "changed since you started" when the study is published, so Overwrite is one click away. Not guessing a sha keeps the check honest.

## C8b scope

1. **Auth** (`lib/stores/github-app.ts`). The GitHub App `bernardo-portfolio-publish` (App 6155573, installation 191384047) is installed on `BernardoDesigns/portfolio` only, with Contents read & write (Metadata read-only is forced by GitHub) and no webhook.
   - Env: `GITHUB_APP_ID`, `GITHUB_APP_INSTALLATION_ID`, `GITHUB_APP_PRIVATE_KEY` (Sensitive) on Production, Preview and Development (amended Dec 11: the editor opens on the live site, so Production publishes).
   - The App signs its own RS256 JWT (backdated 60 s, 10 min life) and exchanges it for an installation token narrowed to this one repo and Contents (read or write, below).
   - **Every publish mints its own fresh token with Contents write, never cached.** Reads get a separate Contents-read token, reused per server instance until 5 minutes before it expires, so no read ever holds a write token.
   - The key is parsed once and never appears in an error, a log or a commit. A bad key says only "GITHUB_APP_PRIVATE_KEY isn't a PEM private key". Escaped `\n` newlines are accepted.
   - Published reads go through the App too, and `GITHUB_TOKEN` is gone.
   - The Secret can't be pulled, so local runs and e2e stay on `STORE=fs`. The real App path is proven on the PR's Vercel preview.
2. **Commit** (`PublishedStore.commit`, `lib/stores/github.ts`). One commit to the content branch through the git data API, with message `publish: <slug>`:
   - It holds `content/case-studies/<slug>.json` (the checked doc, re-validated at the publish bar, never with a `baseSha`) and every `/media/<slug>/<name>` the doc references that isn't already in `public/media/<slug>/` on main. Those come from the private Blob media store (the C7a plan).
   - The conflict check reads the file's sha **at the same head the commit builds on**. If main moves before the ref update, the update is refused as not a fast-forward (422, or 409), and the store tries again from the new head, re-checking. A push that touched this study then becomes a conflict, and an unrelated push is kept. After three tries it fails.
   - An image the media store lacks is a problem line ("…is missing from storage. Upload it again."), and nothing is committed. A 404 on any write is a failure, never a success.
   - At the publish bar, any `/media/` path that isn't one of this study's own uploads (another study's, or not an upload name) is a problem line, so everything the doc references under `/media/` is copied. A draft delete that fails after the commit is logged on the server (the message only).
   - No ruleset, so no bypass.
3. **Conflict.** The draft's `baseSha` is compared with the file's current sha (null when never published). A draft from before C8a has none, so it gets the conflict once.
   - On a mismatch: "The published version changed since you started.", with **Overwrite** (commit anyway) and **Reload**.
   - Reload is Discard's confirm: "Delete the draft? You'll be back at the published version… This can't be undone." Then it opens the published version.
4. **Publish** (`publishDraft(slug, etag, overwrite)` replaces C8a's `checkPublish`). It loads the stored draft (a moved or missing one is a conflict, an unreadable one a problem), runs the checks, commits, then deletes the draft with `ifMatch`.
   - A failed delete doesn't turn a done publish into an error. A draft left behind keeps the old `baseSha`, so its own publish asks before overwriting.
5. **Editor.**
   - While publishing it reads "Publishing…". Autosave is paused, as in C8a.
   - On success it reads "Published. Building…" (C9 follows the build to Live), and the header says "Published".
   - The tab takes the new sha as its `baseSha` and forgets the draft's etag, so the next edit starts a new draft (ifAbsent) from the new published version.
   - An edit made mid-publish is saved that way, and the header moves back to "Unpublished changes".
6. **fs fake** (`STORE=fs`). The commit writes the JSON to `STORE_FS_PUBLISHED_DIR` (default `content/case-studies`) and media to `STORE_FS_PUBLIC_MEDIA_DIR` (default `public/media`), with the same checks and errors.
   - In dev that's the working tree, to commit by hand.
   - The gate e2e points both at a temp copy seeded from the repo.

## C8b tests

- `lib/stores/__tests__/commit.test.ts`: an in-memory fake of GitHub's git data and contents APIs (flat trees, a ref that refuses a non-fast-forward with 422). It checks:
  - one commit holds the JSON plus only the missing media, made under one fresh token
  - a baseSha mismatch, or a null baseSha on a published study, commits nothing
  - overwrite works
  - a never-published study publishes
  - an unrelated push mid-publish is retried and kept, while a push to this study becomes a conflict on the retry
  - a missing image commits nothing
  - a draft with `baseSha`, a doc below the bar, or a foreign media name is refused before any call
  - errors carry the status, never the token
- **fs fake:** the same writes and refusals.
- **App tokens:** the JWT verifies against the generated key pair's public key (iss, 10-minute life, backdated), and the request is narrowed to one repo and Contents. Reads reuse the token and a publish mints a new one. Escaped newlines work. Neither a bad key nor a refused exchange echoes anything secret.
- `lib/edit/__tests__/actions.test.ts` (`publishDraft`, fs stores in temp folders, so the repo is never written):
  - success commits the doc and its image, drops the `baseSha` and deletes the draft
  - failing checks publish nothing
  - changed → overwrite
  - a pre-C8a draft conflicts
  - a never-published study publishes
  - a missing image is named
  - a moved or missing draft is a conflict
  - an unreadable draft is a problem
  - signed out is refused
- `lib/stores/__tests__/select.test.ts`: the App variables are required and `GITHUB_TOKEN` no longer counts. A bad key is refused without being echoed.
- **Gate e2e:** `media.e2e.ts` ends by publishing against the fake. It sees "Published. Building…" and "Published", then checks the published JSON carries the uploaded cover and no `baseSha`, and that the 2560px cover was copied. After a reload the editor opens from the published page. `editor.e2e.ts` no longer publishes, since its draft has more to do.
- **Real App:** on the PR's Vercel preview, by hand (see the PR).

## C8a tests

- `lib/content/__tests__/publish-checks.test.ts`: a sample with a video passes and loses its `baseSha`; title, alt and an empty link each name their block; a video the fake doesn't know is refused, naming the block.
- `lib/edit/__tests__/actions.test.ts`: `baseSha` kept with the draft, none for never published, a bad one refused; `checkPublish` passes, lists problems, is a conflict on a moved or missing draft, refuses without a session.
- `lib/edit/__tests__/load.test.ts`: `baseSha` from the published page, from the draft, null for a draft without one.
- `lib/stores/__tests__/select.test.ts`: published reads with GitHub alone (Production, no Blob); draft stores refused there with the words; each half asks only for its own variables.
- `lib/media/__tests__/vimeo.test.ts`: the import guard now allows the publish checks, and pins that only the editor's actions import those.
- `e2e/gate/editor.e2e.ts`: "Published" with no Publish button on open; "Unpublished changes" after a save; Publish says ready; "Published" again after discard.

## Size

C8a: 200 counted lines after two rounds of Critic fixes, 160 before (estimate ~130). Tests, this spec and e2e are left out.

C8b: 363 counted lines after two rounds of Critic fixes, 340 before (estimate ~200), measured against C8a's branch: past the 350 stop, under the 400 cap. The retry loop, the fs fake's writes and the token module ran over.

## Out of scope

Live build polling (C9). Styling the status, button and list (site, S11). Embed allowlist checks (no Embed block yet). Wording that tells a GitHub failure (5xx, retries used up) apart from a lost session: both read "Couldn't publish: the server didn't answer, or you were signed out…", and the draft and tab are intact. Updating an index file on publish: there is none; order and visibility live in each study's own JSON. History and rollback (Vercel instant rollback or a git revert for now).
