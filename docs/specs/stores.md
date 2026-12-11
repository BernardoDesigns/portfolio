# C3: storage seams, Blob, env, proxy on Vercel

cms lane. Light ceremony: contract tests as proof, a code-only Critic, no screenshots (nothing visual).

## Scope

1. **Two stores in `lib/stores/`.**
   - `DraftStore`: `load`, `save`, `list` and `delete` one case study draft per slug. Each draft carries an `etag`. Preconditions give autosave its optimistic concurrency, and a failed one throws `DraftConflictError` in every adapter:
     - `ifMatch` on `save` or `delete`: the stored draft must still have that etag, and must still exist.
     - `ifAbsent` on `save`: there must be no draft yet, so two tabs starting the same draft can't overwrite each other.
     - An empty `ifMatch` is an error, never "no check".
   - `PublishedStore`: `read` (doc plus its git blob `sha`, the `baseSha` publish will check) and `list` (slugs). Read-only. `commit` arrives in C8.
   - Every doc is parsed on the way in and out: drafts at the draft bar, published at the publish bar. A slug must match the slug pattern before any path is built from it, so no adapter can be walked out of its folder.
2. **Adapters.**
   - Real: Vercel Blob (private store, `drafts/<slug>.json`) and the GitHub contents API (`content/case-studies/<slug>.json` on the content branch).
   - Fakes: the filesystem. Drafts go under `.data/drafts/` (gitignored). Published docs are read from `content/case-studies/`, with the same git blob sha GitHub would report.
   - Picked by `STORE`: `fs` or `remote`. Unset means `remote` when `VERCEL_ENV` is `preview` or `production`, and `fs` everywhere else, so dev, walks and CI never touch the network by default. It reads `VERCEL_ENV`, not `VERCEL`, because `vercel env pull` writes `VERCEL=1` on a dev machine. `remote` checks its env vars up front and names every missing one.
   - A GitHub 404 on one file means "not published". A 404 on the folder means a wrong owner, repo, branch or token, and it throws.
3. **Contract tests.** One suite runs against both fakes. The same suite runs against the real adapters when `STORE_CONTRACT=remote` is set by hand, and is skipped otherwise.
4. **`.env.example`** lists every variable with a comment. No secrets: only the public repo owner, name and branch are filled in.
5. **Blob store.** A private store for project `portfolio`, linked to Preview and Development only (amended Dec 11: Production too, since the editor opens on the live site). It needs a logged-in Vercel CLI or the dashboard (see the PR).
6. **Proxy on Vercel (carried from PR 7).** `proxy.ts` reads `content/` with `fs` at runtime. Checked on this PR's preview (Dec 10), through Vercel's share link because the preview is behind Vercel Authentication:
   - A fresh bad slug was rejected by proxy (`x-matched-path: /404`), and a real slug rendered. So `fs` works in proxy on Vercel, and no build-time slug list is needed.
   - The 404 page came back with HTTP **200**, not 404 (raw curl, `x-matched-path: /404`). Vercel serves the prerendered `/404` as a static file with 200, where `next start` gives 404. Fixed here: the rewrite now sets `status: 404`. Re-checked on the preview after the push.

## Out of scope

Publishing (C8), the editor and autosave wiring, image uploads, the media store.

## Size

Estimate about 300 counted lines × 1.0. Tests, the spec and e2e don't count. Hard stop 350. Actual: 347 lines of code (proxy fix included), plus a 35-line `.env.example` that's almost all comments and is counted as docs (382 if it's counted as code). The Critic's precondition, race and 404 fixes account for the overrun.

## Remote run (Dec 10)

Store `portfolio-drafts`: private, iad1, OIDC, connected to Preview and Development only at the time (Production since Dec 11). `STORE_CONTRACT=remote` against real Blob and real GitHub: 53 pass, 1 skipped (the bad-file case needs a fixture). The first run caught two things the fakes couldn't, both fixed:

- `get` returns the weak etag `W/"…"` for the same blob `put` called `"…"`. `load` strips the `W/`.
- `ifMatch` on a missing key comes back as a plain `BlobError` ("The specified key does not exist."), not `BlobNotFoundError`. It's mapped to a conflict now.

Create-only, list right after a put, and racing saves behaved on the first run.

To re-run, put `BLOB_STORE_ID` and `VERCEL_OIDC_TOKEN` (from `vercel env pull --environment development`) and the `GITHUB_*` variables in the environment, then run `STORE_CONTRACT=remote npm test -- lib/stores`.
