# SPEC: Search engines can read the site

Bernardo, Jan 1, 2027: "Yes let's do SEO today", answering "The main thing the plan held for after launch is SEO, and none of it is built yet: no sitemap, no search description for each case study, and no structured data".

Gaps: 5, 5 answered
The answers are the session's picks, taken from the dry run's suggestions. Bernardo was not asked: none of them changes a page.
- Gap 1: What proves a hidden study stays out of the sitemap? | answer: the browser test also reads the build's own `content/case-studies`, finds every study marked hidden and expects none in the sitemap, and a unit test does it on a hidden copy of a sample
- Gap 2: Must the locked sitemap's 503 show in the local run? | answer: no, `next start` keeps a static page's 200, so it is read as the existing lock test reads it: 200 or 503, `retry-after: 3600`, noindex, and no `<urlset`
- Gap 3: Where do the ugly cases live? | answer: unit tests on copies of the samples; no file under `content/` changes
- Gap 4: Which words describe him in the structured data? | answer: the one sentence the meta description uses
- Gap 5: Does the sitemap ask the store about each study? | answer: changed after the Critic read the build (Jan 1, 2027). It asks the store once, for the list of every slug it holds as locked (`list()`), beside the photography question, and drops those slugs as well as site.json's. With no answer it fails closed: home and `/work` only. Before: "no, site.json only", which named a study for the minutes between a lock and its build, and one whose private copy outlived an unlock

## Goal

Someone who searches for Bernardo, or for what he has built, finds the site, and the result says what the page is.

Core task: none, visual-only
Proof: `npx playwright test --config e2e/gate/playwright.config.ts seo`

## User and core tension

A recruiter or design lead looks him up by name before a call. The site should say as much as possible to a search engine about what is public, and nothing at all about what is hidden, locked or unpublished.

Promises:

- A hidden or locked page is never told to a search engine.
  Check: `npx playwright test --config e2e/gate/playwright.config.ts seo site-lock` | against: fake
  Kept when: every study the build's files mark hidden is absent from the sitemap, a study the private store holds as locked leaves it with no build, "/photography" leaves it while that page is hidden, and while the whole site is locked the sitemap's address answers with Under construction ("retry-after", noindex) and no "<urlset"
- What he publishes is not changed by this build.
  Check: `python3 .github/atelier/published-content.py - origin/main` | against: real
  Kept when: it names no file

## Found (live site, Jan 1, 2027)

- `/robots.txt` and `/sitemap.xml` answer 404. No page has a canonical address, and the same site also answers at its vercel.app address.
- Every page carries one description, home's. Studies already store a search title and description (`seo.title`, `seo.description`), and the page uses only the title. Two public studies, atelier and ai-fluent-design-system, store neither.
- No structured data anywhere.
- `/projects/gridspace-sift` (an old address) is sent for good to `/work/gridspace-sift`, which is a 404: the study isn't on the site.

## Acceptance criteria

Titles and descriptions
- [ ] Home's title is "Bernardo Garcia, Principal Product Designer". It keeps the description it has.
- [ ] Every other page under `app/(site)` ends its title in " | Bernardo Garcia" (a template in `app/(site)/layout.tsx`). The editor's titles and the 404's don't change.
- [ ] A study's title is still `seo.title`, or its headline. Its description is `seo.description` trimmed, or else its summary's plain words (`plainText`, lib/content/card) cut to 160 characters: whole sentences while they fit; if the first doesn't fit, whole words and "…". With no words at all, it has no description of its own.
- [ ] `/work` and photography have a description of their own (words below). A later photography page's names its number.
- [ ] No page but the root layout sets `openGraph` or `twitter` (docs/specs/share-card.md stands). `e2e/gate/share-card.e2e.ts` checks today that og:description equals the description on every page: that becomes "og:description is the site's own sentence".

Canonical addresses
- [ ] Home, `/work`, each public study, `/photography` and each later page of its roll name their own address on https://bernardodesigns.com as canonical. Each page sets its own, never a layout (a layout's is inherited).
- [ ] A hidden study, a locked study (gate or opened), locked photography, a draft preview, Under construction and the 404 have no canonical. Their robots lines stay as they are. Locked pages' metadata doesn't change at all, apart from the title's ending.

robots.txt (`app/robots.ts`)
- [ ] Allows everything except `/api/`, and names https://bernardodesigns.com/sitemap.xml. It does not name `/edit`, hidden studies or any locked address. It answers 200 while the whole site is locked.

Sitemap (`app/sitemap.ts`)
- [ ] Lists home, `/work`, every study in `listPublicCaseStudies()` that neither site.json lists as locked nor the private store holds as locked, and `/photography`. Whole addresses on the domain. A study's `lastModified` is its `updatedAt`; the others have none. No priority or change frequency (Google ignores both).
- [ ] Made on each request (`await connection()` before the store is read: a store read that looks at the clock while a page is built ahead fails on Vercel, docs in lib/lock/visitor.ts). The store is asked once, both questions side by side under one 3 second wait: `photosClosed()` and `list()`. `/photography` is left out while the store says that page is hidden. When the store fails or doesn't answer in time the sitemap fails closed: home and `/work` only, no study and no photography, with a `console.error`.
- [ ] While the whole site is locked it answers 503 as every public address does: `/sitemap.xml` is added to the proxy's matcher on a line of its own. A signed-in editor still gets it.

Structured data (JSON-LD, one `<script type="application/ld+json">` a page, every `<` written as `\u003c`)
- [ ] Home: a `@graph` of `WebSite` (name "Bernardo Garcia", alternateName ["Bernardo Designs", "bernardodesigns.com"], url) and `ProfilePage` whose mainEntity is the `Person` (name, jobTitle "Principal Product Designer", url, description, and sameAs: GitHub and LinkedIn from `siteConfig`, and the Flickr stream from lib/flickr/photos). `@id`s "#website" and "#person" on the domain. No image: there is no portrait on the site.
- [ ] A public study: a `@graph` of `Article` (headline = its own headline, description, url, dateModified, keywords from its labels when it has any, author = the Person with `@id`, name and url, isPartOf = the WebSite's `@id`) and `BreadcrumbList` (Home, Work, the study).
- [ ] None on a hidden study, a locked one, a draft preview, or anywhere else.

Old address
- [ ] `/projects/gridspace-sift` goes to `/work` by the catch-all, as every old study without a page does.

In edit mode: the same. Edit pages are not touched.

Words on the screen (the browser tab and search results only):
- home | title: "Bernardo Garcia, Principal Product Designer"
- other pages | title ending: " | Bernardo Garcia"
- work | description: "Case studies by Bernardo Garcia, a principal product designer working across AI products, design systems and code."
- photography | description: "Photographs by Bernardo Garcia." then a space and the page's sentence when site.json has one
- photography, later pages | description: "Photographs by Bernardo Garcia, page 2."

## States to cover

Nothing visible: only the document's head, two text files and a data script change

- default
- hidden study
- locked study
- hidden photography
- whole site locked

## Data to cover

- Longest: a summary past 160 characters, and one whose first sentence alone is
- Missing: no search title or description; a summary with no words; a study with no labels
- Hostile: `</script>` in a title
- Fixture source: the sample-* studies and the gate's throwaway studies

## Motion to cover

none, no motion. The script must not disturb the page's ViewTransition boundaries (the comments in `app/(site)/page.tsx` and `work/[slug]/layout.tsx`): it goes inside the `<main>`.

## Visual baseline

none, nothing visible

Sketch: none, nothing on the page changes

## Where

- New: `lib/content/seo.ts` (pure: the site's address, the cut, the two graphs, the JSON writer) with its unit tests, `app/robots.ts`, `app/sitemap.ts`, a small `components/JsonLd.tsx`, `e2e/gate/seo.e2e.ts`.
- Changed: `app/layout.tsx` (the address from one constant, if `tests/site/share-card.test.ts` still holds), `app/(site)/layout.tsx`, the public pages' metadata, `proxy.ts` (matcher only), `lib/old-addresses.ts`, `e2e/gate/share-card.e2e.ts`, `e2e/gate/site-lock.e2e.ts`.

## Out of scope and protected paths

Out of scope:

- Changing stored words: search titles for the two studies without one, and alt text on images. Both are Bernardo's published content and go to him as drafts.
- Fields in the editor for the search title and description (new visible UI, sketch first).
- A share card or share title for each study.
- Google Search Console: needs his Google account. No DNS change is part of this. (Added after: the tag that proves the site is his is on home, `GOOGLE_VERIFICATION` in `lib/content/seo.ts`.)

Protected paths:

- `content/`
- `public/media/`
