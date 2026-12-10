# Assumptions

Session C2 slice 2, cms lane, feat/link-safety. Motion: none, this PR has no screen. C1's entries follow below it.

## Needs my decision

## B1
- Choice: media `src` (Image, Gallery, BeforeAfter, cover, ogImage, Video poster) stays stricter than the shared rule: a site path, or a URL that passes the shared rule and is `https:`. `http:` and `mailto:` fail there.
- Why: the shared rule allows `http:` and `mailto:`, but an image over `http:` is mixed content on the live site and a `mailto:` image means nothing. Keeps C1's A8.
- Kind: unspecified
- Where: lib/content/schema.ts (mediaSrc)
- Verdict:

## For the record (C2 slice 2)

## B2
- Choice: URLs are read with the platform `URL` parser, so schemes are compared the way a browser reads them (`JavaScript:`, ` javascript:` and `java\tscript:` all fail). A site path must resolve to this site's own origin, so `//host`, `/\host` and `/<tab>/host` are refused, since a browser treats each as another host.
- Why: a string prefix check misses those spellings.
- Kind: unspecified
- Where: lib/content/schema.ts (protocolOf, isSitePath)
- Verdict:

## B3
- Choice: any rich text mark with `attrs.href` goes through the rule, not only `link`; an `href` of `null` or no href passes. An empty `href: ""` fails; if the editor ever writes `""` for an unset link, that draft won't save until this is relaxed.
- Why: Tiptap writes `null` for unset link attrs, and a link with no href can't run anything.
- Kind: unspecified
- Where: lib/content/schema.ts (richTextMark)
- Verdict:

## B4
- Choice: the Video `videoId`/`vimeoUrl` cross-check is skipped when `vimeoUrl` already fails its own check (bad scheme or not Vimeo), so a bad link gives one message, not two.
- Kind: unspecified
- Where: lib/content/schema.ts (checkAcrossBlocks)
- Verdict:

## C1 (feat/content-model)

## A1
- Choice: `blurDataURL` from the plan's image ref is left out of the schema; strict objects reject it.
- Why: a blur placeholder is a base64 data URL, which breaks the promise "Content references media by URL and never embeds it". Phase 4 can derive blur at build time or store it as a URL.
- Kind: unspecified
- Where: lib/content/schema.ts (imageRef)
- Verdict:

## A2
- Choice: Data to cover is the gate's literal "none, not data-driven"; the test data list moved under Goal.
- Why: the spec gate only knows UI data cases (longest string, missing fields, counts), and adding one would have changed the five states you approved.
- Kind: unspecified
- Where: SPEC.md
- Verdict:

## A3
- Choice: Video poster points at our own placeholder `/samples/notes-video-poster.png`, aspect 1.7778 (16:9), both set by hand.
- Why: you said fill them by hand until C7; I didn't fetch or invent a Vimeo thumbnail URL.
- Kind: unspecified
- Where: content/case-studies/sample-field-notes.json
- Verdict:

## A5
- Choice: Draft mode relaxes only required text (title, alt, quote text, metric values and labels) and allows an empty gallery. Shapes, types, URLs and ids are checked the same in both modes, so a just-added Image or Video with no src yet, or a Metrics block with no items, can't save as a draft.
- Why: a half-written draft has to save, but a malformed one shouldn't. Moved here after the Critic's finding 2: where that line sits is the core-tension call, and it matters most when the editor lands (C2 onward).
- Kind: unspecified
- Where: lib/content/schema.ts
- Verdict:

## A6
- Choice: Rich text checks node types (and heading level 2 to 4) recursively; text content, attrs other than heading level, marks and extra keys aren't checked. So `{ "type": "text" }` with no text, or an extra key on a node, pass. (A `javascript:` link mark passed too until C2 slice 2, which checks every mark's `href`.)
- Why: your scope said "top-level shape and node types only". Moved here after the Critic's finding 6, since Tiptap would refuse some of these on load.
- Kind: unspecified
- Where: lib/content/schema.ts (richTextNode)
- Verdict:

## For the record

## A4
- Choice: `getPublicCaseStudy(slug)` returns nothing for hidden case studies, next to `getCaseStudy` (editor) and `listPublicSlugs` (static params).
- Why: with Cache Components on, `dynamicParams = false` isn't available, so a slug left out of static params can still render at runtime. The site lane's page should call `notFound()` when it returns undefined.
- Kind: unspecified
- Where: lib/content/repo.ts
- Verdict:

## A7
- Choice: Video `poster` is `{ src, width, height }` with no alt; `aspect` is a number (width / height); `hash` optional, lowercase hex.
- Why: the plan names the props but not their shapes. The play button, not the poster, carries the accessible name.
- Kind: unspecified
- Where: lib/content/schema.ts
- Verdict:

## A8
- Choice: Divider and Spacer `size` is `sm | md | lg`; Gallery `columns` is 2 to 4; `year` is 1990 to 2100; media `src` is an `https://` URL or a site path starting with `/`.
- Why: the plan names these props without ranges.
- Kind: unspecified
- Where: lib/content/schema.ts
- Verdict:

## A9
- Choice: Public list sorts by `order`, then slug. A bad file fails the whole load with one error listing every bad file.
- Why: the build should stop on any broken case study rather than quietly drop it.
- Kind: unspecified
- Where: lib/content/repo.ts
- Verdict:

## A10
- Choice: Ten generated gradient PNGs (about 245 KB in all) in `public/samples/`, made with a stdlib script. Both samples are public; the hidden case is covered by temp-dir test fixtures.
- Why: keeps the real samples renderable and the hidden rule tested without a hidden sample file.
- Kind: unspecified
- Where: public/samples/, lib/content/__tests__/content.test.ts
- Verdict:

## A11
- Choice: In the content map, system copy (404, draft banner) and editor chrome copy are drafted by the site lane and approved by you; everything else is yours.
- Why: you said you write everything "unless it says otherwise"; these are the pieces that usually come with the UI.
- Kind: unspecified
- Where: docs/content-map.md
- Verdict:

## A12
- Choice: Vitest config is `vitest.config.mts` and includes `lib/**/*.test.ts` only.
- Why: `.ts` triggered Vite's ESM-as-CommonJS warning, and Playwright specs under `e2e/` must not be picked up later.
- Kind: unspecified
- Where: vitest.config.mts
- Verdict:

## A13
- Choice: After the Critic pass: optional pattern fields (`anchor`, Video `hash`) accept an emptied `""`; the Video `videoId` must appear in `vimeoUrl`; cross-block checks run even when other parts of the doc fail; repo functions renamed `loadAllCaseStudies` and `listPublicCaseStudies` so the hidden-inclusive one can't be mistaken for the public one.
- Why: Critic findings 3, 5, 7 and 10, each with a test.
- Kind: unspecified
- Where: lib/content/schema.ts, lib/content/repo.ts
- Verdict:
