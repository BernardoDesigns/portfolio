# CMS plan (reference)

Copied from the New Portfolio project on Dec 9 2026 so both windows can read it.

- `01-research-summary.md`: why Puck, Git JSON, Blob drafts, Vimeo.
- `02-build-plan.md`: architecture, content model, editing mechanics, phases.

Decisions since then that override the plan (chunk plan v3.3):

- No OAuth or Auth.js. `/edit` sits behind a simple password gate of our own (hashed env var, signed cookie, `proxy.ts` plus a re-check in every Server Action).
- Next 16 uses `proxy.ts`, not `middleware.ts`.
- Deferred past launch: Columns and Embed blocks, masonry and carousel galleries, IndexedDB restore, split-on-paste, index management UI, SEO beyond basic titles.
- The "checks ok" ruleset needs the portfolio's GitHub App as a bypass actor before Publish can commit to main.
- Live address: www.bellwetherdesigns.io.
