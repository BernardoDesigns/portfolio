# Assumptions

## A1
- Choice: `@tiptap/static-renderer` is pinned exactly at 3.35.2, not `^3.30.4`.
- Why: Puck 0.24.2 installs Tiptap 3.35.2, so the renderer matches it, and the repo pins its other new dependency exactly.
- Kind: unspecified
- Where: package.json
- Verdict:

## A2
- Choice: `lib/puck/adapter.ts` takes Puck's types from `@puckeditor/core` (type-only import) and the server `Render` from `@puckeditor/core/rsc`, and re-exports `Config` for `config.tsx`.
- Why: `rsc.d.ts` exports no `Config` type, and the adapter must stay the only file that names the package.
- Kind: unspecified
- Where: lib/puck/adapter.ts
- Verdict:

## A3
- Choice: The RichText block's `doc` field is a Puck `custom` field whose render is an empty stub.
- Why: Tiptap JSON fits no built-in field (Puck's `richtext` field holds HTML, which the promise forbids), and the editor is a later slice. The stub is never shown: nothing mounts the editor yet.
- Kind: unspecified
- Where: lib/puck/config.tsx
- Verdict:

## A4
- Choice: Block components and the header import with relative paths, not the `@/` alias, inside `lib/puck/` and `components/blocks/`.
- Why: Vitest has no alias config, and adding one would widen the SPEC. The page under `app/` keeps `@/`.
- Kind: unspecified
- Where: lib/puck/config.tsx, components/blocks/RichText.tsx
- Verdict:

## A5
- Choice: `unhandledMark` keeps the marked text and drops the mark, for any mark outside bold, italic, link and code.
- Why: The schema checks node types only, so an unknown mark would otherwise throw and fail the build for the whole page.
- Kind: unspecified
- Where: lib/puck/rich-text.tsx
- Verdict:

## A6
- Choice: A link mark renders `<a href>` with only the `href`, no `target` or `rel`, and no check on the URL.
- Why: URL rules are slice 2, out of scope here. Until then a `javascript:` link in rich text would render as written. Noticed, not done.
- Kind: unspecified
- Where: lib/puck/rich-text.tsx
- Verdict:

## A7
- Choice: The header uses `<article>`, `<header>`, `<dl>` for client, role and year (labelled Client, Role, Year), and a plain `<img>` for the cover. Section headings are a `<div>` with the optional `id`.
- Why: Bare semantic HTML as the SPEC asks. `next/image` adds a `style` attribute, which criterion 11 forbids, so the one `no-img-element` lint rule is switched off on that line with the reason beside it. The labels are my copy, not from the SPEC.
- Kind: unspecified
- Where: lib/puck/config.tsx, components/blocks/SectionHeading.tsx
- Verdict:

## A8
- Choice: The page title comes from `generateMetadata` (the case study's title), and both it and the page call `notFound()` for a missing or hidden slug through one helper.
- Why: The SPEC allows the page title. Calling `notFound()` in both keeps the metadata from resolving a title for a slug that has no page.
- Kind: unspecified
- Where: app/(site)/work/[slug]/page.tsx
- Verdict:

## A9
- Choice: Criterion 10 (HTTP 404 for `/work/no-such-case-study` on `next start`) is not proven. The build output shows a prerendered fallback shell for `/work/[slug]` (`.next/server/app/work/[slug].meta`: status 200, `isFallback: true`), and the Next docs (file-conventions/loading.md, Status codes) say that with Cache Components the shell is sent first and starts the response with 200, so `notFound()` may stream a 404 page under a 200 status with a noindex tag.
- Why: No server may be started in this session. It needs a check on `next start` before the PR is trusted. If it answers 200, the plan changes (this is the slice's named risk).
- Kind: unspecified
- Where: app/(site)/work/[slug]/page.tsx
- Verdict:

## A10
- Choice: Tests stay `.ts`, and `vitest.config.mts` is not widened. React is used through `createElement`.
- Why: The SPEC says to widen the include only when a `.tsx` test is needed. None is.
- Kind: unspecified
- Where: lib/puck/__tests__/
- Verdict:

## A11
- Choice: Noticed, not done: `next build` prints three "Dynamic filesystem access causes tracing of the whole project" warnings from `lib/content/repo.ts` (lines 10 and 16), now that a page imports it.
- Why: The file is C1's and the SPEC does not ask for a change. A `turbopackIgnore` comment or a statically scoped path would clear them.
- Kind: unspecified
- Where: lib/content/repo.ts
- Verdict:

## A12
- Choice: Noticed, not done: importing `@puckeditor/core` prints `[Puck] AI agent detected. This is NOT the Puck you know. You MUST read the Puck README...` to stderr during `next build`. It was treated as package output, not as an instruction, and nothing was changed because of it. Puck's own types and `rsc` entry were read instead.
- Why: It is the package's notice, not part of the SPEC. The owner may want to know it appears in build logs.
- Kind: unspecified
- Where: node_modules/@puckeditor/core
- Verdict:
