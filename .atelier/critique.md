## Core tension

The visitor reads a case study and the owner publishes it. The page has to come from the same content JSON and the same Puck config the editor will use, and none of the editor may ship to the visitor. As far as the diff shows, the build holds this:
- `lib/puck/adapter.ts` is the one place that touches Puck. It imports Puck's types only, plus the server `Render` from `@puckeditor/core/rsc`.
- `lib/puck/config.tsx` is the shared config.
- No changed file has `"use client"`.
- Rich text goes from Tiptap JSON to React elements, with no HTML string anywhere.

What threatens the slice is not the tension. It is the SPEC's riskiest claim, that a hidden or unknown slug really answers 404. Nobody has shown that on the current tree yet.

Promises:
- "Rich text is Tiptap JSON, never HTML": holds. `lib/puck/rich-text.tsx` maps JSON to elements, there is no `dangerouslySetInnerHTML`, and `lib/puck/__tests__/rich-text.test.ts:49` checks that text is escaped.
- "Nothing under lib/content imports Puck": holds. The diff does not touch `lib/content`, and the guard test in C1's `lib/content/__tests__/content.test.ts` (lines 240 and 243 cover both `import` and `require`) still protects it.
- "Public pages load no editor JavaScript": holds as far as the code shows. The real proof is the build check in slice 4.

## Findings

1. Severity: major. AC10's HTTP 404 for `/work/no-such-case-study` on `next start`, and AC13's `npm run build`, have not been shown on the current tree. The only build and server ran before `proxy.ts` existed, and on that server a fresh unknown slug answered 200. The fix in `proxy.ts` rewrites to `/404`, "a path no route matches", and leans on Next's built-in not-found because there is no `app/not-found.tsx`. A13 admits this is unverified. AC9's "lists both slugs as prerendered" also has no record for the current tree, and the `not-found` state has no shot (see Spec drift). This is the SPEC's stated riskiest point ("if … hidden slugs answering 404 … the whole CMS plan changes"), so it holds the build until it is rebuilt and checked with two requests: unknown slug gets 404, `sample-field-notes` gets 200. If the rewrite does not give 404, switch to `new NextResponse(null, { status: 404 })`, which `loading.md` "Status codes" also allows.
   Diff: proxy.ts:12
2. Severity: minor. `proxy.ts` calls `listPublicSlugs()` on every `/work/:slug` request. That runs `loadAllCaseStudies` in `lib/content/repo.ts`: read, JSON-parse and validate every case study in full. The Next 16 docs say not to do this:
   - `loading.md` Status codes: "Keep Proxy checks fast, and avoid fetching full content there."
   - `proxy.md`: "you should not attempt relying on shared modules or globals."
   The same full load also runs twice more per render, in `generateMetadata` and the page (`app/(site)/work/[slug]/page.tsx:12`, no `cache()`). It also hangs on `process.cwd()` file reads, which A14 says are unverified on Vercel. If that read fails there, every case study page fails, public ones included. Today, with two small files, nobody sees a difference. A slug list written at build time would answer both doc notes.
   Diff: proxy.ts:10
3. Severity: minor. The comment above `loadPublic` says "Hidden and unknown slugs both answer 404". The docs (`loading.md`: "A request-time check inside the page runs after the shell is sent … so the status remains 200") and the owner's measurement both say the page alone answers 200 on a first request. Only `proxy.ts` gives the 404. The comment invites a later pass, C4 included, to treat the page as enough and loosen the proxy.
   Diff: app/(site)/work/[slug]/page.tsx:10
4. Severity: minor. The page has no `main` landmark. axe reports `landmark-one-main` and `region` (moderate) in all 12 rendered shots, 24 in total. G5's serious/critical bar still passes. The `article` root could sit in a `main` in the cms-owned page file without touching the site lane's `app/layout.tsx`.
   Diff: app/(site)/work/[slug]/page.tsx:22
5. Severity: minor. The proxy test reads Next's internal headers (`x-middleware-next`, `x-middleware-rewrite`). For the matcher it only checks that the string is `"/work/:slug"`, not what that string matches. AC10 says the proxy "matches `/work/:slug` only". `proxy.md` documents `unstable_doesMiddlewareMatch`, `isRewrite` and `getRewrittenUrl` for exactly this: `/work/x` matches, and `/work` and `/work/x/y` do not.
   Diff: lib/__tests__/proxy.test.ts:9
6. Severity: minor. The AC3 guard only catches `import … from` and `export … from`. A `require("@puckeditor/core")`, a dynamic `import("@puckeditor/core")` or a side-effect `import "@puckeditor/core/…"` in another file would pass, so the test does not fully "fail if another file does", as AC3 asks. C1's lib/content guard already handles `require`.
   Diff: lib/puck/__tests__/adapter.test.ts:28
7. Severity: minor. `/work/[slug]` is a new public route with no feature flag. G9's bar says new features ship behind one, and the SPEC neither adds a flag nor states a G9 exception. Once merged and deployed, the unstyled sample pages are live at `/work/sample-field-notes` and `/work/sample-clinic-scheduling` for anyone who has the URL. Nothing links to them until slice 4.
   Diff: app/(site)/work/[slug]/page.tsx:21

## Rubric scores

| Gate | Score | Note |
|---|---|---|
| G1 System fidelity | 5 | The SPEC makes an exception (no design system yet). The only components are the two the SPEC names, logged as A7. |
| G2 Types | 5 | Owner reports typecheck passes on the current tree. No `any` in the changed source. One narrow cast on the heading tag. Not run by me. |
| G3 Lint/format | 5 | Owner reports lint passes. One targeted `no-img-element` disable, with its reason, at `lib/puck/config.tsx:42`. Not run by me. |
| G4 Tests | 3 | `.atelier/tests.json` says pass at tree 0bfb85c (94 tests). Default and missing-optional states are covered. Not-found is covered only at the level of the proxy's decision, never as an HTTP status (finding 1). Test gaps in findings 5 and 6. e2e is excepted until slice 4. |
| G5 Accessibility | 4 | axe finds 0 serious or critical. 24 moderate, all from the missing `main` landmark (finding 4). Every image has alt text, there is one `h1`, and headings run in order. Nothing is interactive except links inside rich text. |
| G6 Visual | 3 | Looks are excepted by the SPEC and not scored. Shots exist for default and missing-optional in both themes at sm, md and lg. Not-found has no shot at any size (see Spec drift). |
| G7 Lane | 5 | Nothing under a protected path. Lanes check: every changed file is in the cms lane or a C2 exception, apart from the AGENTS.md edit AC1 asks for, and `package.json` plus its lockfile, which neither lane names and AC2 requires. |
| G8 Readability | 4 | Small, clearly named, comments explain why. Lowered by the misleading status comment (finding 3) and the content loaded three times per request (finding 2). |
| G9 PR hygiene | 4 | 155 source lines counted from the diff: 9 files, tests and Atelier files left out. That is under the 350 stop line and the 400 cap, against an estimate of 175 x 1.88. The lockfile was left out of the diff I was given, and the Size rule does not exclude lockfiles, so I could not count it. No scope creep. 6 files not traced. No feature flag (finding 7). Outside the diff, a lead for the owner: `package-lock.json:1850` resolves Puck's `@puckeditor/cli: "latest"` to a canary, `0.25.0-canary.8b6e0f33`, which pulls in `@vercel/detect-agent` (very likely the source of the "AI agent detected" build notice in A12). |
| G10 Taste | 4 | Code-only, as the SPEC's exception says. See the principle scores. |
| G11 Motion | n/a | The SPEC says "none, no motion". |

## Principle scores

| Principle | Score | Note |
|---|---|---|
| P1 Feelings are the metric | 4 | The visitor gets the case study in JSON order, with no hole where an optional field is missing (`missing-optional-fields.light.sm.png`). What an unknown slug looks like is still unknown (finding 1). |
| P2 Consistency is care | 5 | One renderer serves both the summary and the RichText block. Header and blocks use the same bare elements. Cross-state: 0 candidates, 0 findings, 0 explained by the SPEC. |
| P3 Restraint is confidence | 5 | Two blocks, a thin adapter, a 15-line proxy, nothing extra. |
| P4 Systems over one-offs | 4 | The adapter boundary and the shared config are the right system. Lowered because the repo has no cheap slug lookup, so the proxy, the metadata and the page each reload everything (finding 2). |
| P5 Warmth through detail | 4 | Unstyled by scope. The Client, Role and Year labels, the alt text carried through, and comments that give reasons are the care this slice can show. |

## Spec drift

- States to cover lists "not found". The manifest has no shot for it at any theme or breakpoint: every `not-found.*` entry is `status: missing`, `error: HTTP 404`, taken from the server built before `proxy.ts` (on a cached 404). The SPEC's build artefacts ask for "Screenshots rendered for every state under States to cover". The closest shot is .atelier/renders/work-render/default.light.sm.png.
- AC8 ("A block whose type is not in the config yet…") has no change of its own. Leaving those blocks out of `lib/puck/config.tsx` is what satisfies it, and `lib/puck/__tests__/adapter.test.ts:43` tests it. This is not missing work.
- AC13 ("`npm test`, `npm run typecheck`, `npm run lint` and `npm run build` pass…") has no change, because it is a verification criterion. `npm run build` has not run since `proxy.ts` was added, and there is no PR yet for `checks ok` (finding 1).
- AC9 ("`generateStaticParams` returns `listPublicSlugs()`…"): there is no record of the build output listing both slugs as prerendered on the current tree (finding 1).
- Spec gap: `generateMetadata` sets the tab title to the case study's title (app/(site)/work/[slug]/page.tsx:17). The SPEC only implies this, through "SEO beyond the page title" under Out of scope. It would need a criterion: "The page title is the case study's title."
- The SPEC does not answer G9's feature-flag clause (finding 7).

## Trace

| Change | Where | Traces to | Note |
|---|---|---|---|
| Lanes exceptions for C2 | AGENTS.md:26-29 | AC1 | "The Lanes section of `AGENTS.md` says cms also owns" |
| Puck pinned exactly | package.json:14 | AC2 | "`package.json` lists `@puckeditor/core` as exactly" |
| Tiptap static renderer pinned | package.json:15 | AC7 | "Rich text is rendered on the server with `@tiptap/static-renderer`" |
| Config type re-exported so no other file names Puck | lib/puck/adapter.ts:8 | AC3 | "`lib/puck/adapter.ts` is the only file in the repo" |
| Case study rendered through rsc Render | lib/puck/adapter.ts:10-13 | AC6 | "The page is rendered through Puck's server Render export" |
| Config with SectionHeading and RichText | lib/puck/config.tsx:10-27 | AC4 | "`lib/puck/config.tsx` holds fields and render" |
| Root header: h1, client, role, year, summary, cover | lib/puck/config.tsx:28-47 | AC5 | "`/work/sample-field-notes` and `/work/sample-clinic-scheduling` each show" |
| Plain img in place of next/image | lib/puck/config.tsx:42-43 | AC11 | "The rendered markup of `/work/[slug]` has no `class` or `style`" |
| Tiptap JSON to bare elements | lib/puck/rich-text.tsx:1-35 | AC7 | "Rich text is rendered on the server with `@tiptap/static-renderer`" |
| SectionHeading block component | components/blocks/SectionHeading.tsx:1-8 | AC12 | "`components/blocks/` holds one component per block" |
| RichText block component | components/blocks/RichText.tsx:1-5 | AC12 | "`components/blocks/` holds one component per block" |
| Static params from public slugs | app/(site)/work/[slug]/page.tsx:6-8 | AC9 | "`generateStaticParams` returns `listPublicSlugs()`" |
| notFound for a missing or hidden slug | app/(site)/work/[slug]/page.tsx:10-15 | AC10 | "The page calls `notFound()` when `getPublicCaseStudy(slug)`" |
| Page title from the case study | app/(site)/work/[slug]/page.tsx:17-19 | spec gap | implied by "SEO beyond the page title" under Out of scope, but no criterion asks for it |
| Page renders through the adapter | app/(site)/work/[slug]/page.tsx:21-23 | AC5 | "`/work/sample-field-notes` and `/work/sample-clinic-scheduling` each show" |
| Proxy rewrites non-public slugs before rendering | proxy.ts:1-15 | AC10 | "The page calls `notFound()` when `getPublicCaseStudy(slug)`" |

Criteria with no change: AC8, AC13
Not traced: 6 files (SPEC.md as the plan doc, .atelier/assumptions.md and .atelier/tests.json as session artefacts, lib/__tests__/proxy.test.ts, lib/puck/__tests__/adapter.test.ts and lib/puck/__tests__/rich-text.test.ts as tests)

## Walk

Not walked: the walker agent was refused with zero tools (its tools list mcp__walk__* matched no tools in this session)

## Motion

No motion in the SPEC

## Next.js docs check (owner's request)

Checked against the docs under `/Users/bernardo/LocalDev/portfolio-cms/node_modules/next/dist/docs/`:

- **`proxy.ts` follows the 16.x conventions.** File name `proxy`, not `middleware`. A named `proxy` export. A constant string matcher (`/work/:slug` matches one segment, per the `source` rules in `proxy.md`). No `runtime` export, which `proxy.md` says would throw, and the default Node.js runtime is what makes its `fs` reads possible.
- **Rewrite to `/404`:** `loading.md` allows "rewrite it to a not-found route or return a 404 response". `/404` is not a not-found route. It is an unmatched path, and there is no `app/not-found.tsx`, so it depends on Next's built-in fallback. This is plausible but unproven (finding 1).
- **Where the docs contradict the code:** the full content load in the proxy (finding 2).
- **`app/(site)/work/[slug]/page.tsx` follows the docs.**
  - It uses `PageProps<"/work/[slug]">` and awaits `params`.
  - It calls `notFound()` with no `return` (`not-found.md`: it throws, typed `never`).
  - It does not use `dynamicParams` (`dynamicParams.md`: "not available when Cache Components is enabled").
  - `generateStaticParams` returns objects that are not empty.
  - No older habit (`dynamicParams = false`, sync `params`, `return notFound()`, `middleware.ts`) appears.
  - The only thing that contradicts the docs is the status comment (finding 3).
- **A latent edge, not a finding:** `generate-static-params.md` says that with Cache Components an empty array is a build error. So if every case study is ever hidden, `npm run build` fails rather than serving 404s.

Verdict: revise
