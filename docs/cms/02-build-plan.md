---
title: Click-to-edit case study CMS, build plan for Atelier
project: New Portfolio
date: 2026-12-08
status: draft for review
depends_on: 01-research-summary.md
scope: architecture, content model, editing mechanics, build steps. Visual design is Atelier's call.
---

# Build plan: click-to-edit case study CMS

## 0. Brief for Atelier

Build a Next.js 16 portfolio on Vercel where the owner (one person) signs in, opens any case study, edits it directly on a canvas that renders the real site components, sees every change autosaved as a draft, and pushes one **Publish** button that commits the case study to GitHub and ships it live.

**Fixed decisions**

- Hosting: Vercel
- Published content: JSON files in the GitHub repo (source of truth)
- Drafts: autosaved to Vercel Blob (private store), with a local IndexedDB safety net
- Editor engine: Puck (`@puckeditor/core`, pinned at 0.21.x) wrapped in our own adapter
- Rich text: Puck `richtext` field (Tiptap), rendered on the server with `@tiptap/static-renderer`
- Images: Vercel Blob (public store), served with `next/image`
- Video: Vimeo embeds only (no video hosting on our side)
- Auth: Auth.js with GitHub OAuth, allowlisted to the owner's GitHub account
- GitHub writes: a GitHub App installed on the portfolio repo only

**Atelier owns:** the look of the public site, the look of the editor chrome (toolbar, panels, publish bar, states), block visual variants, motion.

### The mental model

Three layers, from fastest to most permanent:

| Layer | Metaphor | What lives there | When it writes |
| --- | --- | --- | --- |
| IndexedDB (browser) | Pencil in hand | Every keystroke | Instantly |
| Vercel Blob draft | Proofing table | Latest draft per case study | ~1.5s after you stop typing |
| GitHub `main` | The archive | Published case studies | Only on Publish |

## 1. Architecture

```
Browser (signed in)
  /edit/[slug]  -- Puck editor (client only, lazy loaded)
     │  onChange → IndexedDB (instant)
     │  debounced → Server Action saveDraft()  --> Vercel Blob  drafts/<slug>.json
     │  Publish   → Server Action publish()   --> GitHub App: atomic commit to main
     │                                             content/case-studies/<slug>.json
     ▼
Vercel builds on push to main  -->  static pages /work/[slug]
Draft preview: /work/[slug] with Draft Mode cookie reads Blob draft instead of repo
```

**Repo layout**

```
app/
  (site)/work/[slug]/page.tsx        public page, static, reads repo JSON
  (site)/work/page.tsx               index of case studies
  edit/[slug]/page.tsx               editor shell (auth gated)
  api/auth/[...nextauth]/route.ts
  api/draft/enable/route.ts          turns on Draft Mode for preview
  api/upload/route.ts                Blob client-upload token
  api/vimeo/oembed/route.ts          resolve a Vimeo URL to id, hash, title, thumbnail, size
lib/
  content/schema.ts                  Zod schemas for doc + every block
  content/migrations.ts              schemaVersion upgrades
  content/repo.ts                    read published JSON from fs at build
  content/drafts.ts                  Blob get/put with ETag
  content/publish.ts                 GitHub App commit logic
  puck/config.tsx                    Puck component config (fields + render)
  puck/adapter.ts                    the only file that imports Puck internals
components/blocks/                   the real block components (Atelier styles these)
content/case-studies/*.json          published content
```

## 2. Content model

One JSON file per case study. It's Puck's data shape plus our own envelope, validated with Zod on every save and publish.

```jsonc
{
  "schemaVersion": 1,
  "slug": "fintech-onboarding",
  "updatedAt": "2026-12-08T02:10:00Z",
  "root": {
    "props": {
      "title": "Rebuilding onboarding for a fintech app",
      "client": "Acme Bank",
      "role": "Lead Product Designer",
      "year": 2025,
      "summary": "<tiptap json>",
      "cover": { "src": "https://…blob…/cover-x7f.jpg", "alt": "…", "width": 2400, "height": 1600 },
      "tags": ["Mobile", "Design System"],
      "order": 3,
      "hidden": false,
      "seo": { "title": "", "description": "", "ogImage": null }
    }
  },
  "content": [
    { "type": "RichText", "props": { "id": "rt-1", "doc": { /* tiptap json */ } } },
    { "type": "Gallery",  "props": { "id": "g-1", "layout": "grid", "images": [ /* image refs */ ] } }
  ],
  "zones": {}
}
```

### Block library (v1)

| Block | Key props | Notes |
| --- | --- | --- |
| `SectionHeading` | `eyebrow`, `title` (inline text), `anchor` | Feeds an optional table of contents |
| `RichText` | `doc` (Tiptap JSON) | Marks: bold, italic, link, code. Nodes: paragraph, h2 to h4, lists, blockquote |
| `Image` | `image` ref, `caption`, `size` (inline / wide / full) | |
| `Gallery` | `images[]`, `layout` (grid / masonry / carousel), `columns` | Drag to reorder inside the field |
| `Video` | `vimeoUrl`, `videoId`, `hash` (unlisted), `mode` (player / loop), `poster`, `aspect`, `caption` | Vimeo only. Poster and aspect come from oEmbed on paste. `loop` mode is muted autoplay |
| `BeforeAfter` | `before` image, `after` image, `labels`, `startPosition` | `react-compare-slider`, keyboard accessible |
| `Embed` | `url`, `provider` (figma / loom / youtube), `aspect`, `caption` | URL normalized and checked against an allowlist |
| `Quote` | `text`, `attribution`, `role` | |
| `Metrics` | `items[]` of `{ value, label }` | |
| `Columns` | `ratio`, two child zones | Puck slot/zone for nesting |
| `Divider` / `Spacer` | `size` | |

**Image ref** (shared shape): `{ src, alt, width, height, blurDataURL?, focalPoint? }`. `alt` is required before publish.

**Rules**

- Every block has a stable `id` so drafts, diffs and anchors survive reordering.
- Rich text is always Tiptap JSON, never raw HTML.
- Media is referenced by URL. Binary files never go into Git.
- `schemaVersion` bumps come with a migration in `migrations.ts` that runs on read.
- The content JSON is ours, not Puck's. The adapter maps it to and from Puck's data shape, so the editor can be swapped later without touching content.
- Slugs are generated from the title until first publish, then locked. Renaming a published slug writes an entry to `content/redirects.json` so old links keep working.

## 3. Editing UX mechanics

Visuals are Atelier's. These are the behaviors the editor must have.

### Entering edit mode
- Signed in owner sees a small "Edit" affordance on any `/work/[slug]` page. It links to `/edit/[slug]` and keeps scroll position via the block `id` in the URL hash.
- `/edit/new` creates a case study from a starter template (title, cover, one RichText).

### On the canvas
- Click any text to type in place (Puck inline text + richtext with `contentEditable: true`).
- Click a block to select it. Its fields show in a side panel for non-text props (layout, media, toggles).
- Drag to reorder; add blocks from a block palette or a "+" between blocks.
- Images: drop a file directly on the block or click "Replace".
- Videos: paste a Vimeo link anywhere on the canvas (or into the Video block) and it becomes a Video block with poster and aspect ratio filled in.
- Undo / redo with Cmd+Z / Shift+Cmd+Z (Puck history).
- Viewport toggle: mobile / tablet / desktop widths, so responsive behaviour is checked while editing.
- Clean paste: pasting from Notion, Google Docs or Word into a RichText block keeps headings, lists, links, bold and italic, and strips everything else (fonts, colors, inline styles). Pasting several paragraphs with headings into an empty spot offers to split them into blocks.

### Autosave
- Every change writes to IndexedDB at once.
- After 1.5s idle, `saveDraft()` sends the full doc to the server, which validates with Zod and writes `drafts/<slug>.json` to Blob using `ifMatch` ETag (optimistic concurrency).
- Status pill states: **Saving…**, **Draft saved**, **Offline, saved on this device**, **Couldn't save, retrying**.
- On load, if IndexedDB is newer than the Blob draft (for example after going offline), offer "Restore local changes?".

### Draft vs published
- Header shows **Published** (no draft) or **Unpublished changes** (draft differs from repo).
- "Preview" opens the real `/work/[slug]` in Draft Mode so the owner sees the draft exactly as visitors would.
- "Discard draft" deletes the Blob draft and reloads the published version (with a confirm).

### Publish
1. Client calls `publish(slug)`.
2. Server loads the Blob draft, runs Zod validation plus publish checks (alt text on all images, title present, every Vimeo video still resolves through oEmbed, embeds on allowlist). Errors come back as a list that jumps to the offending block.
3. Server checks the draft's `baseSha` against the current file SHA on `main`. If they differ, show "The published version changed since you started. Overwrite or reload?"
4. GitHub App makes one atomic commit: `content/case-studies/<slug>.json` (plus the index file if order or visibility changed). Message: `publish: <slug>`.
5. Delete the Blob draft and record the new `baseSha`.
6. Editor shows a publish bar: **Committed → Building → Live**, polling the Vercel deployment for that commit. Link to the live page when done.

Rollback in v1 is a Vercel instant rollback or a Git revert. A "History" panel is a later phase.

## 4. Auth and security

- Auth.js (NextAuth v5) with the GitHub provider. Only the owner's GitHub numeric user id (env `EDITOR_GITHUB_ID`) can sign in.
- Middleware gates `/edit/*`, `/api/draft/*`, `/api/upload`, `/api/vimeo/oembed`.
- Every Server Action re-checks the session. Never trust the client.
- GitHub App with `contents: write` on the portfolio repo only. Private key in Vercel env, installation tokens minted per publish.
- Blob: private store for drafts, public store for media. Upload tokens limited by content type and size.
- Vimeo iframes use `player.vimeo.com` only, with `dnt=1` by default.
- Editor code is dynamically imported on `/edit` only. Public pages ship zero Puck or Tiptap editing JS.
- Embeds render in sandboxed iframes from an allowlist of hosts.

## 5. Rendering and performance

- Public pages: `generateStaticParams` over `content/case-studies/*.json`, fully static. Rebuild on push.
- Rendering uses Puck's `<Render>` with the same `config` as the editor. Rich text goes through `@tiptap/static-renderer` to React on the server.
- Draft Mode: `/api/draft/enable?slug=` sets the cookie after auth; the page then reads from Blob instead of the repo and shows a "Draft preview" banner.
- Images: `next/image` with stored width and height (no layout shift) and blur placeholders.
- Video: lite Vimeo facade. Render the oEmbed thumbnail (via `next/image`) with a play button; swap in the `player.vimeo.com` iframe on click. `loop` mode blocks mount the iframe with `background=1` (paid Vimeo plan) or `autoplay=1&loop=1&muted=1` when they scroll into view, and pause when they leave.
- Content is never fetched client-side on public pages. Everything ships as static HTML, which keeps it fast and crawlable.
- SEO: each case study outputs `CreativeWork` JSON-LD (title, summary, year, client, cover) and gets an Open Graph image generated from its cover and title with `next/og` unless one is set by hand. `sitemap.ts` and `robots.ts` come from the same content files.
- If deploy lag ever feels too slow, phase 2 option: read published JSON from GitHub at request time with `use cache` + `cacheTag('case-study:<slug>')` and call `revalidateTag` after the commit. Start with rebuild on push since its simpler and keeps every publish an immutable deploy.

## 6. Build phases

Each phase ends in something demo-able.

**Phase 1: Foundation**
- Next.js 16 app on Vercel, TypeScript, Cache Components on.
- Zod content schema + 2 sample case studies as JSON in repo. Between them, the samples use every block type, and one is left as a draft, so rendering and the publish flow both get exercised from day one.
- Static `/work` and `/work/[slug]` rendering every block type with placeholder styling.
- Done when: sample case studies render on a Vercel preview URL.

**Phase 2: Editor on the canvas**
- Atelier designs the editor chrome first as a small kit of reusable pieces (toolbar, block palette, side panel, status pill, publish bar, validation list, empty and error states), built from the site's own design tokens, and prototypes it clickable before persistence is wired. Changing the UI after the data plumbing is in is the expensive mistake.
- Auth.js GitHub login with allowlist, gated `/edit/[slug]`.
- Puck config for all blocks, inline text and richtext editing, reorder, add, delete, undo.
- Adapter layer so Puck internals live in one place.
- Done when: owner can edit a case study in the browser (changes not saved yet).

**Phase 3: Drafts and autosave**
- IndexedDB layer, `saveDraft()` to Blob with ETag, status pill, restore flow.
- Draft Mode preview of `/work/[slug]`.
- Done when: close the tab mid-edit, reopen on another device, draft is there.

**Phase 4: Media**
- Blob client uploads for images (drag and drop on the block), dimension + blur capture.
- Vimeo Video block: paste to embed, oEmbed lookup (cached), poster + aspect fill, player and loop modes.
- Embed block with URL normalization and allowlist.
- Before/after block.
- Done when: every block type can be fully authored from the editor.

**Phase 5: Publish**
- GitHub App, atomic commit, `baseSha` conflict check, pre-publish validation list.
- Publish bar with Committed → Building → Live using the Vercel deployments API.
- Discard draft.
- Done when: one click takes an edit from draft to the live site.

**Phase 6: Polish and hardening**
- Atelier's visual pass on site and editor chrome.
- Accessibility pass (keyboard editing, focus states, slider and video controls).
- Case study index management (order, hide, new, duplicate).
- Error tracking, basic analytics.
- Playwright tests for: edit → autosave → reload → publish.

**Later (not v1)**
- Version history panel (Git log per file, restore any version as a draft).
- Scheduled publishing, shareable preview links.
- AI assists (Puck AI to scaffold a case study from notes).
- Migration path to Payload or Tina if multi-editor ever becomes a need.
- Mobile quick edit: a lightweight text-only editing mode for fixing a typo from your phone, with the same draft and publish flow.
- More collections edited the same way: About, experience timeline, clients, awards, speaking. Each one is a JSON file with its own small block set.
- One-time importer for existing case studies (Notion export or an old site's HTML) into the content JSON.

## 7. Domain and running costs

- Domain: point it at Vercel (move nameservers to Vercel DNS or add the A and CNAME records at the registrar). SSL is automatic, so no separate certificate setup or Cloudflare proxy is needed. If Cloudflare is already in the mix, keep it DNS only, because proxying in front of Vercel causes caching and SSL headaches.
- Add the custom domain to the domain privacy list of any Vimeo video that uses it.

| Service | Expected cost for this site |
| --- | --- |
| Vercel | Hobby is free; Pro is $20 per month if you want team features or Edit Mode |
| Vercel Blob | Pennies a month at portfolio scale (images only) |
| GitHub | Free (private repo, GitHub App) |
| Vimeo | Whatever plan you already have |
| Domain | Your existing registrar fee |

## 8. Environment variables

```
AUTH_SECRET, AUTH_GITHUB_ID, AUTH_GITHUB_SECRET, EDITOR_GITHUB_ID
GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY, GITHUB_APP_INSTALLATION_ID
GITHUB_REPO_OWNER, GITHUB_REPO_NAME, GITHUB_CONTENT_BRANCH=main
BLOB_STORE_ID (drafts, private), BLOB_MEDIA_STORE_ID (public), BLOB_READ_WRITE_TOKEN (client upload tokens)
VIMEO_PAID_PLAN=true|false (picks background mode vs. plain autoplay loop)
VERCEL_API_TOKEN, VERCEL_PROJECT_ID (publish status polling)
```

## 9. Acceptance criteria for v1

- [ ] Owner can sign in with GitHub; anyone else is rejected.
- [ ] Every text element on a case study is editable in place.
- [ ] All 11 block types can be added, edited, reordered and removed on the canvas.
- [ ] Changes autosave within 2 seconds of idle and survive a tab close.
- [ ] Draft preview matches the published render pixel for pixel.
- [ ] Publish validates, commits once to GitHub and the change is live after the build.
- [ ] Public pages load no editor JavaScript.
- [ ] Lighthouse performance 90+ on a media heavy case study (mobile).
- [ ] Pasting a formatted section from Notion or Google Docs comes through clean.
- [ ] Each published case study has JSON-LD, an OG image and a sitemap entry.

## 10. Open questions for Bernardo

1. Does the main portfolio repo already exist, or should Atelier create it?
2. Are you on Vercel Hobby or Pro? (Pro unlocks Edit Mode and team features; not required for this plan.)
3. Which Vimeo plan are you on? Paid plans unlock clean, controls-free background loops. Also, do any videos use domain-level privacy? If so we'll add the Vercel preview domain to the list.
4. Any existing case study content to import (Figma, Notion, an old site)? If so we'll add an import step in Phase 1.

## 11. Changelog and Bernardo's findings

This plan is a living doc. Bernardo will drop in his own research from time to time; each finding gets logged here with what it changed, so Atelier can see why the plan moved.

| Date | Source | Change |
| --- | --- | --- |
| 2026-12-08 | Bernardo | Dropped Mux. All video is Vimeo embeds. Video block, rendering, env vars and open questions updated. |
| 2026-12-08 | Bernardo's article batch 1 (6 Medium articles, see 03-article-findings.md) | Added clean paste, slug lock and redirects, content JSON kept separate from Puck, editor chrome kit prototyped first, SEO (JSON-LD, OG images, sitemap), sample content covering every block plus a draft, domain and cost section, and later ideas (mobile quick edit, more collections, importer). |
