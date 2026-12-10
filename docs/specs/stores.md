# C3: storage seams, Blob, env, proxy on Vercel

cms lane. Light ceremony: contract tests as proof, a code-only Critic, no screenshots (nothing visual).

## Scope

1. **Two stores in `lib/stores/`.**
   - `DraftStore`: `load`, `save`, `list` and `delete` one case study draft per slug. Each draft carries an `etag`. `save` and `delete` take an optional `ifMatch` and throw `DraftConflictError` when it's stale, which is the optimistic concurrency the autosave plan needs.
   - `PublishedStore`: `read` (doc plus its git blob `sha`, the `baseSha` publish will check) and `list` (slugs). Read-only. `commit` arrives in C8.
   - Every doc is parsed on the way in and out: drafts at the draft bar, published at the publish bar. A slug must match the slug pattern before any path is built from it, so no adapter can be walked out of its folder.
2. **Adapters.**
   - Real: Vercel Blob (private store, `drafts/<slug>.json`) and the GitHub contents API (`content/case-studies/<slug>.json` on the content branch).
   - Fakes: the filesystem. Drafts go under `.data/drafts/` (gitignored). Published docs are read from `content/case-studies/`, with the same git blob sha GitHub would report.
   - Picked by `STORE`: `fs` or `remote`. Unset means `remote` on Vercel and `fs` everywhere else, so dev, walks and CI never touch the network by default. `remote` checks its env vars up front and names every missing one.
3. **Contract tests.** One suite runs against both fakes. The same suite runs against the real adapters when `STORE_CONTRACT=remote` is set by hand, and is skipped otherwise.
4. **`.env.example`** lists every variable with a comment. No values.
5. **Blob store.** A private store for project `portfolio`, linked to Preview and Development only. It needs a logged-in Vercel CLI or the dashboard (see the PR).
6. **Proxy on Vercel (carried from PR 7).** `proxy.ts` reads `content/` with `fs` at runtime. Check it on this PR's preview: a fresh bad slug must get a 404. If it doesn't, switch to a slug list built at build time.

## Out of scope

Publishing (C8), the editor and autosave wiring, image uploads, the media store.

## Size

Estimate about 300 counted lines × 1.0. Tests, the spec and e2e don't count. Hard stop 350.
