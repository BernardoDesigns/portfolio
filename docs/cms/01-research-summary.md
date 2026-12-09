---
title: Click-to-edit case study CMS, research summary
project: New Portfolio
date: 2026-12-08
status: draft for review
---

# Click-to-edit case study CMS: research summary

## TL;DR

Nobody sells exactly the thing you described (edit right on the page, Git as the source of truth, autosaved drafts, one Publish button) as a single product. The closest off-the-shelf option is TinaCMS, but its editing happens in a sidebar form next to a preview, and it's mid-migration to a new major version. The strongest path in late 2026 is to **compose it**:

- **Puck** (MIT, React) for the on-canvas editor. Since v0.21 (Jan 2026) it does drag and drop *and* inline rich text right on the canvas, using your real site components.
- **Git (GitHub)** as the vault for published content, one JSON file per case study.
- **Vercel Blob** as the sketchbook where autosaved drafts live between publishes.
- **Next.js 16 on Vercel** to render pages statically and rebuild on publish.
- **Vimeo embeds** for video (you already host there), **Vercel Blob** for images.

Think of it like a print studio. The repo is the archive of approved prints, the draft store is the proofing table, and the editor is the press you work at. Nothing leaves the proofing table until you hit Publish.

## What "state of the art" looks like right now

Four patterns show up again and again accross the articles, repos and vendor docs:

1. **Edit in context, not in a form.** The industry moved from "admin panel + preview tab" to "click the thing on the page." Vercel built a whole toolbar feature around it (Edit Mode / Content Link), and Sanity, Payload, Tina, Storyblok and DatoCMS all ship some version of it.
2. **Same components for editing and rendering.** The editor renders your actual production components so what you see is truly what ships. Puck and Tina both lean on this.
3. **Structured blocks, not one big HTML blob.** Content is stored as typed JSON (blocks with props), with rich text as a nested JSON doc (usually ProseMirror/Tiptap). This keeps design control with the components and lets agents or migrations work on the content safely.
4. **Editing code never ships to visitors.** Editor bundles load only behind auth or draft mode, so the public site stays lean.

## Options we looked at

| Option | Storage | Editing UX | Drafts + publish | Fit for you |
| --- | --- | --- | --- | --- |
| **Puck 0.21** (open source) | Bring your own (JSON) | True on-canvas: drag/drop, inline rich text (Tiptap based), custom UI via overrides | You build it (they give `onPublish` + history) | **Best UX fit.** We wire Git + drafts ourselves |
| **TinaCMS** (open source + TinaCloud) | Git (Markdown/MDX/JSON) | Click-to-edit opens a sidebar form next to a live preview | Editorial workflow on TinaCloud (branches, draft vs ready for review) | Strong Git story, but sidebar editing and V4 rewrite in progress |
| **Keystatic** | Git (YAML/JSON/MDX) | Separate admin UI, no on-page editing | GitHub mode works through branches/PRs | Good for docs, misses the on-page goal |
| **Outstatic** | Git via GitHub API | Separate admin panel | Basic | Fast to set up, limited customization |
| **RepoPress** (new, MIT) | Git | Side-by-side editor and preview | Draft, review, approved, published, publish opens a PR | Interesting, early access, docs focused |
| **Sanity (Presentation)** | Hosted DB | Very polished click-to-edit, real-time | Built-in drafts, versions, releases | Best-in-class editor, but not Git |
| **Payload v3** | Postgres/Mongo | Live preview in admin | Built-in drafts + autosave + versions | Great if we ever leave Git; runs inside Next.js |
| **Fully custom** (Tiptap overlay on the live page) | Any | Exactly what we design | We build all of it | Max control, most effort |

### Notes on each

**Puck.** 13.7k GitHub stars, MIT. v0.20 added inline text editing on the canvas and v0.21 added a proper `richtext` field on Tiptap with `contentEditable: true` for in-place editing, plus a plugin rail and an AI beta that generates pages from your component config. The editor is a React component, so it lives inside our Next.js app. Data is a plain JSON tree that we persist however we like. Its UI can be overridden and composed, which matters because Atelier owns the look and feel of the editor chrome too.

**TinaCMS.** Fully open source since 2023, very active in 2026 (70+ PRs in May and June, 200k monthly downloads). Tina V4 was announced with auth moving to WorkOS, and visual editing no longer needs React thanks to a tiny vanilla JS bridge. It's the most mature Git-backed choice, but clicking an element focuses a field in a sidebar form rather than letting you type on the page. Starting a new build in the middle of a major version change is a risk we'd rather avoid.

**Keystatic / Outstatic.** Great Git-backed admin panels for developer blogs. Neither does in-page editing, so they miss the core ask.

**Sanity / Payload.** These are the gold standard for drafts, versions and visual editing, but they keep content in a database. Parked for now since you want GitHub, but our content model is designed so moving to Payload later is a mapping job, not a rewrite.

**Vercel Edit Mode.** Vercel's toolbar can light up editable fields on preview deployments, but it's a Pro/Enterprise feature and it links out to a CMS rather than editing on the page itself. Useful idea, not our engine.

## Supporting pieces

**Rich text editor.** Tiptap is the default recommendation in 2026 (MIT core, stable v3, good extension model, a static renderer that turns Tiptap JSON into React or HTML on the server). Puck's richtext field is built on it, so we get it for free. Lexical and BlockNote were considered; Lexical still has no 1.0 and BlockNote is heavier and more opinionated.

**Rendering and caching.** Next.js 16 Cache Components give us `use cache`, `cacheTag`, `revalidateTag(tag, 'max')` and `updateTag` for read-your-own-writes. Since published content sits in the repo, public pages can be fully static and rebuilt on each publish commit.

**Images.** Vercel Blob: client uploads (no transfer charge on upload), files up to 5 TB, multipart for big files, CDN cached. Best practice is to treat blobs as immutable (random suffix on every upload), which pairs nicely with Git referencing them by URL.

**Video.** All video comes from Vimeo (updated 2026-12-08, Mux dropped). Vercel's own conformance rules warn against self-hosting video in Next.js, and Vimeo already handles adaptive streaming. Useful embed parameters: `dnt=1` (no tracking, all plans), `autoplay`, `loop`, `muted` (all plans), and `background=1` for chromeless muted loops, plus `controls=0` and `color`, which need a paid Vimeo plan (Creator and up). Vimeo's oEmbed endpoint returns the title, thumbnail and dimensions for any public or unlisted video, so the editor can fill in the poster and aspect ratio on paste. To keep the page fast, show the thumbnail first and only load the iframe when it's played or scrolled into view (the "lite embed" pattern).

**Before/after sliders.** `react-compare-slider` (supports any React content, keyboard accessible) is the go-to.

**Embeds.** Figma and Loom both have embed URLs. We'll use an allowlist of providers and normalize URLs on paste.

**Committing to GitHub.** A GitHub App with access to just the portfolio repo, writing multi-file atomic commits through the Git Data API (tree + commit + ref update). `octokit-commit-multiple-files` wraps this nicely.

## Why we're not just using Tina

Tina is the obvious answer for "Git-backed visual CMS" and a fair second choice. We're going custom-composed because:

- You asked to edit **on the page**. Puck does that; Tina does a sidebar.
- You want **autosaved drafts with one Publish**. In Tina that means branch workflows on TinaCloud; with our setup it's a draft file and one commit.
- Atelier wants **full control over the editor's look**. Puck's UI is overridable piece by piece.
- Tina V4 is in flight. Puck is stable at 0.21 with a clear release cadence.

If Puck ever hits a wall, the fallback is Tina V4 once it's stable, and the content model below maps to it without much drama.

## Risks to keep an eye on

- **Puck is pre-1.0.** API changes happen between minor versions. Pin the version and wrap it in our own thin adapter.
- **Deploy lag on publish.** A Git commit triggers a Vercel build, so "live" is roughly 30 to 90 seconds after Publish. The editor should show that progress honestly.
- **Two sources of state.** Draft (Blob) and published (Git) can drift if the repo is edited by hand. We store the base commit SHA with every draft and check it on publish.
- **Vimeo privacy settings.** If a video is set to "embed only on specific domains", the Vercel preview URLs need to be on that list too, or drafts will show a blocked player.
- **Vimeo background mode** needs a paid Vimeo plan. On a free plan, loops fall back to `autoplay=1&loop=1&muted=1` with controls visible.

## Sources

- [Puck repo](https://www.github.com/measuredco/puck), [Puck 0.21 release](https://puckeditor.com/blog/puck-021), [Puck 0.20 release](https://puckeditor.com/blog/puck-020), [Puck rich text docs](https://puckeditor.com/docs/integrating-puck/rich-text-editing)
- [TinaCMS App Router docs](https://tina.io/docs/frameworks/next/app-router), [TinaCMS May & June 2026 news](https://tina.io/blog/tinacms-news-may-june-2026), [Tina self-hosted overview](https://tina.io/docs/self-hosted/overview), [Visual editing meets Markdown (Vercel)](https://vercel.com/blog/visual-editing-meets-markdown)
- [Payload v3 vs Keystatic vs Outstatic (PkgPulse, 2026)](https://www.pkgpulse.com/guides/payload-cms-v3-vs-keystatic-vs-outstatic-headless-cms-2026), [Payload vs Sanity for Next.js 2026](https://dev.to/nayankyada/payload-cms-vs-sanity-for-nextjs-in-2026-an-honest-comparison-498), [Keystatic review 2026](https://makerstack.co/reviews/keystatic-review/)
- [RepoPress](https://repo-press.vercel.app/)
- [Vercel Edit Mode docs](https://vercel.com/docs/edit-mode), [Vercel Draft Mode docs](https://vercel.com/docs/draft-mode), [Visual editing on a self-built Next.js 16 CMS](https://dev.to/nextblockcms/implementing-vercel-visual-editing-on-a-non-headless-nextjs-16-cms-3mle)
- [Which rich text editor framework should you choose (Liveblocks)](https://liveblocks.io/blog/which-rich-text-editor-framework-should-you-choose-in-2025), [Tiptap 3.0 stable](https://tiptap.dev/blog/release-notes/tiptap-3-0-is-stable), [Tiptap static renderer](https://tiptap.dev/docs/editor/api/utilities/static-renderer)
- [Next.js revalidating docs](https://nextjs.org/docs/app/getting-started/revalidating)
- [Vercel Blob docs](https://vercel.com/docs/vercel-blob), [Vercel conformance: no self-hosted videos](https://vercel.com/docs/conformance/rules/NEXTJS_NO_SELF_HOSTED_VIDEOS)
- [Vimeo embed parameters](https://help.vimeo.com/hc/en-us/articles/12426260232977), [Vimeo player.js](https://socket.dev/npm/package/@vimeo/player/overview/2.18.0)
- [react-compare-slider](https://github.com/nerdyman/react-compare-slider)
- [GitHub: simpler API for authoring commits](https://github.blog/changelog/2021-09-13-a-simpler-api-for-authoring-commits/), [octokit-commit-multiple-files](https://www.Github.com/mheap/octokit-commit-multiple-files)
