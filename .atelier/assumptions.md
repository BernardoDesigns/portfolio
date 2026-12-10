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
- Choice: A link mark renders `<a href>` with only the `href`, no `target` or `rel`, and no URL check of its own.
- Why: Updated after the slice 2 merge (717d9ae): `lib/content/schema.ts` now validates every mark href at load time (`safeUrl`), so an unsafe link fails the content load before it reaches the renderer. The renderer relies on that and adds nothing.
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
- Choice: Superseded by the SPEC edit to criterion 10. The pass-1 finding stands: the page's `notFound()` alone runs after the prerendered shell (`.next/server/app/work/[slug].meta`: status 200, `isFallback: true`), so the status can stay 200. `proxy.ts` now answers before rendering. The page keeps `notFound()` as the second line of defence.
- Why: Whether the proxy gives a real 404 is only proven once the owner rebuilds and restarts `next start`; this pass did not run a build.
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

## A13
- Choice: For a non-public slug the proxy rewrites to `/404`, a path no route matches, instead of returning a bare `new NextResponse(null, { status: 404 })`.
- Why: The docs (proxy.md, "Producing a response") support both. A rewrite to an unmatched path should make Next serve its own not-found page with status 404, so a person sees a page, not a blank body. Not yet verified: it needs the rebuilt server. If it answers anything but 404, switch to the bare 404 response.
- Kind: unspecified
- Where: proxy.ts
- Verdict:

## A14
- Choice: `proxy.ts` reads the public slugs through `lib/content/repo.ts` (filesystem reads at request time), although the docs say Proxy should not rely on shared modules or globals.
- Why: The SPEC says the check uses the public slug list. File access from the proxy is only verified locally on `next start`, and still has to be checked on the first Vercel preview.
- Kind: unspecified
- Where: proxy.ts
- Verdict:

## A15
- Choice: The proxy test lives at `lib/__tests__/proxy.test.ts` and imports `../../proxy`, so `vitest.config.mts` is not widened. It checks the decision (matcher, public slug passes, unknown or escaped slug is rewritten), not an HTTP status.
- Why: Vitest only includes `lib/**/*.test.ts`. The real status needs the server. Revise pass: it now uses `unstable_doesMiddlewareMatch`, `isRewrite` and `getRewrittenUrl` from `next/experimental/testing/server` (all three work under Vitest in 16.5.1), so it checks what the matcher matches (`/work/x` yes; `/work`, `/work/x/y`, `/` no) and no longer reads Next's internal headers.
- Kind: unspecified
- Where: lib/__tests__/proxy.test.ts
- Verdict:

## A16
- Choice: The proxy builds its set of public slugs lazily on the first matched request and keeps it in a module-level variable for the life of the server process.
- Why: Published content only changes with a new build and deploy, so it cannot go stale. This replaces a full content load per request. The docs' warning against shared modules or globals in Proxy still applies, and stays under A14.
- Kind: unspecified
- Where: proxy.ts
- Verdict:

## A17
- Choice: The page wraps its slug lookup in React's `cache()`, so `generateMetadata` and the page share one content load per request. `notFound()` stays outside the cached function.
- Why: `fetching-data.md` ("Reusing data with React.cache") and `metadata-and-og-images.md` ("Memoizing data requests") both document it for non-`fetch` data shared by metadata and page, scoped to one request. `getPublicCaseStudy` in `lib/content/repo.ts` is untouched.
- Kind: unspecified
- Where: app/(site)/work/[slug]/page.tsx
- Verdict:

## A18
- Choice: The AC3 guard skips test files (`__tests__` folders and `*.test.*`) and has its own check that the pattern catches static, side-effect, dynamic, `require` and `export ... from` forms.
- Why: Test files hold these import lines as sample strings (C1's content test does), so scanning them would fail on text, not on imports. A test that really imported Puck would not be caught.
- Kind: unspecified
- Where: lib/puck/__tests__/adapter.test.ts
- Verdict:
