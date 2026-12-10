# SPEC: Render spine for case studies (feat/work-render, slice 1 of 4)

## Goal

A published case study becomes a real page: `/work/[slug]` reads the repo JSON and renders it on the server through Puck's Render and a static Tiptap renderer, with no styling yet. This is the riskiest slice of C2, so it goes first and carries only two blocks.

Core task: Read the field notes case study down to its outcome.
Core task done when: Outcome

Note: this is the interim task for slice 1, agreed with the owner. The walk starts on `/work/sample-field-notes`, because the `/work` list arrives in slice 4. The session's real core task (from `/work`, open the field notes case study and start its video) is walked and frozen in slice 4.

Source of truth: `docs/cms/02-build-plan.md` sections 1, 2 and 5, with the overrides in `docs/cms/README.md`.

Puck version: `@puckeditor/core` pinned at exactly `0.24.2`, the newest release on npm. The release notes for 0.22.0, 0.23.0, 0.24.0, 0.24.1 and 0.24.2 were read against 0.21: none changes the data shape, the `./rsc` export or the `react-server` condition that server Render uses, and none removes an API the adapter plan needs. 0.24.0 adds field transforms to Render, which is additive. Two things to know, neither breaks the plan: 0.24.x lists `@puckeditor/cli` as a dependency at `latest` (the lockfile holds the version), and 0.24.2 loads the editor's Inter font from `cdn.puck.run`, which only matters once the editor lands.

## User and core tension

A visitor reading a case study, and the owner who published it. The tension: the page has to come from the same content JSON and the same Puck config the editor will use, while shipping none of the editor to the visitor.

Promises:

- Rich text is Tiptap JSON, never HTML.
- The content JSON is ours, not Puck's: nothing under lib/content imports Puck.
- Public pages load no editor JavaScript.

The spec gate allows three promises and the owner named four. C1's third promise, "Content references media by URL and never embeds it (no base64 in JSON)", still holds and is still enforced by C1's schema tests, which this slice does not touch. It is left off the list above only to fit the gate, and the owner is told so in the report.

## Acceptance criteria

- [ ] 1. The Lanes section of `AGENTS.md` says cms also owns `app/(site)/work/page.tsx`, `app/(site)/work/[slug]/page.tsx` (data loading, generateStaticParams, notFound) and `lib/puck/`, and that `components/blocks/` is created by cms in C2 as bare semantic HTML with no styling, then owned and styled by site from S5 on.
- [ ] 2. `package.json` lists `@puckeditor/core` as exactly `0.24.2`, with no `^` or `~`.
- [ ] 3. `lib/puck/adapter.ts` is the only file in the repo that imports from `@puckeditor/core`, and a test fails if another file does.
- [ ] 4. `lib/puck/config.tsx` holds fields and render for `SectionHeading` and `RichText`, and a root render for the case study header. The other eight launch blocks are not in the config yet.
- [ ] 5. `/work/sample-field-notes` and `/work/sample-clinic-scheduling` each show the case study's title as the page's one `h1`, its client, role and year, its summary, its cover image with its alt text, and every `SectionHeading` and `RichText` block in the order the JSON lists them.
- [ ] 6. The page is rendered through Puck's server Render export (`@puckeditor/core/rsc`), reached only through the adapter.
- [ ] 7. Rich text is rendered on the server with `@tiptap/static-renderer` from Tiptap JSON: paragraph, heading levels 2 to 4, bulletList, orderedList, listItem, blockquote, hardBreak and text, with the marks bold, italic, link and code. A test renders a doc using every one of these and checks the HTML.
- [ ] 8. A block whose type is not in the config yet (Image, Gallery, Video, BeforeAfter, Quote, Metrics, Divider, Spacer) renders nothing and does not fail the build or the page.
- [ ] 9. `generateStaticParams` returns `listPublicSlugs()`, and `npm run build` lists `/work/sample-field-notes` and `/work/sample-clinic-scheduling` as prerendered.
- [ ] 10. The page calls `notFound()` when `getPublicCaseStudy(slug)` returns nothing. `proxy.ts` matches `/work/:slug` only, and for a slug that is not public (unknown or hidden) it answers before any rendering starts, so a request for `/work/no-such-case-study` on the built app (`next start`) gets HTTP status 404, while `/work/sample-field-notes` still gets 200. `dynamicParams = false` is not used: the Next 16 docs say it is not available with Cache Components, and that a check inside the page runs after the shell is sent and keeps status 200. `proxy.ts` does this one job; the password gate extends it in C4.
- [ ] 11. The rendered markup of `/work/[slug]` has no `class` or `style` attribute on any element the blocks or the header produce.
- [ ] 12. `components/blocks/` holds one component per block in the config (`SectionHeading`, `RichText`), each a server component with no `"use client"`.
- [ ] 13. `npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass, and `checks ok` passes on the PR.

## States to cover

- default
- missing optional fields
- not found

## Data to cover

- Missing optional fields: a SectionHeading's eyebrow and anchor can be absent, and then no eyebrow element and no `id` attribute is rendered. `sample-field-notes` has neither; `sample-clinic-scheduling` (the default state) has both.
- Fixture source: the two samples in `content/case-studies/`, approved by the owner as test data in C1.

## Motion to cover

none, no motion

## Visual baseline

none, first build

## Out of scope and protected paths

Out of scope:

- The other eight launch blocks (slice 3) and the Video facade, the `/work` list, the no-editor-JS build proof and the frozen walk (slice 4)
- URL rules for links in rich text (slice 2, merged to main as PR #6 and merged into this branch)
- Any styling, tokens, fonts or layout (site lane, from S5)
- The editor, `/edit`, drafts, Draft Mode, publish, auth and the password gate in `proxy.ts` (C4)
- `app/page.tsx`, `app/layout.tsx` and `app/globals.css` (site lane)
- SEO beyond the page title (JSON-LD, OG images, sitemap)

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`

In scope outside the cms lane, on the owner's yes: `AGENTS.md` (the Lanes update in criterion 1), `components/blocks/` (created bare by cms in this session) and `app/(site)/work/[slug]/page.tsx`.

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no design system exists yet, blocks are bare semantic HTML by the owner's scope
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest unit tests only here, the frozen walk and its e2e check land in slice 4
- G5 Accessibility
- G6 Visual | exception: pages are unstyled on purpose, the site lane styles them from S5
- G7 Lane
- G8 Readability
- G9 PR hygiene
- G10 Taste | exception: nothing is styled yet, the Critic reviews code only
- G11 Motion | exception: no motion in this slice

G9: about 330 source lines (175 x 1.88). Stop and ask past 350.
Split: PR 1 render spine with two blocks; PR 2 link safety in lib/content; PR 3 the remaining seven bare blocks; PR 4 Video facade, the work list, the editor-JS proof and the frozen walk.
Riskiest slice: Puck server Render and Tiptap static render under Cache Components. Why riskiest: if a case study cannot prerender through Puck with hidden slugs answering 404, the whole CMS plan changes.

The factor 1.88 is this project's motion-lab median, on the owner's say-so, in place of 1.4.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover: not applicable, no motion
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Longest realistic strings (title, client, section titles): no real case study content exists yet. Owner: Bernardo, when the first real case study is written.
