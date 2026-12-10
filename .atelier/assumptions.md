# Assumptions

## A1
- Choice: Storybook config and stories use the CSF 3 types (`Preview`, `StorybookConfig`, `Meta`, `StoryObj`), not CSF 4 (`definePreview`).
- Why: with no addons, the CSF 4 factory typed parameters, globals and args as `undefined` or `never` and failed `tsc`. Storybook 11 prints that CSF 3 will be removed later.
- Kind: unspecified
- Where: .storybook/preview.tsx, .storybook/main.ts, stories/Tokens.stories.tsx
- Verdict:

## A2
- Choice: Tailwind runs in Storybook through `@tailwindcss/vite` added in `viteFinal`. The site keeps `@tailwindcss/turbopack`. Both read the same `app/globals.css`, so there is one token file.
- Why: the repo has no PostCSS config, which is what the Storybook Next.js docs assume for Tailwind.
- Kind: unspecified
- Where: .storybook/main.ts, package.json
- Verdict:

## A3
- Choice: The one token file is `app/globals.css`: tokens, theme rules, `.seam`, the focus rule and `.grain`. Semantic aliases `--ground` and `--fg` swap per theme and feed `bg-ground`, `text-fg` through `@theme inline`.
- Why: the SPEC asks for one stylesheet and Storybook and the layout must import the same path.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A4
- Choice: Token names the SPEC did not name: `--rule-slab`, `--rule-outline`, `--rule-divider`, `--duration-pour`, `--ease-pour`, `--seam-count`, `--color-seam`, `--type-*-min/max`, `--leading-*`, `--grain-*`. The type scale is min and max tokens, not clamp ramps.
- Why: the direction gives limits, not slopes, and inventing a fluid slope would be a new value.
- Kind: unspecified
- Where: app/globals.css
- Verdict:

## A5
- Choice: `.seam` draws 12 equal columns with one 1px seam on each column's left edge, so the last column's right edge has no line.
- Why: criterion 7 says 12 equal columns. The direction says 12 lines dividing the width and every image starts and ends on a seam, which would need 13 lines for 12 columns or 11 columns for 12 lines. Noticed, not resolved: the owner should say which one.
- Kind: unspecified
- Where: app/globals.css (.seam)
- Verdict:

## A6
- Choice: The grain layer is `position: fixed; z-index: -1` in the root stacking context, with the ground painted on `<html>`. Light fills it from Ink and multiplies, dark fills it from Poured grey and screens, both through one `--fg` fill. The tile is an inline SVG data URI (feTurbulence fractalNoise, 320px, stitched) used as `mask-image`.
- Why: (Pass 2: the ground is painted on `<html>` only, and a test fails if any other file paints it, because a box with its own ground would cover the grain. In full-page harness shots a fixed layer only covers the first 800px, so the lower part of a long shot shows no grain.) A negative z-index layer sits above the ground and below all in-flow type and images without touching their z-index. The SVG holds no color, so the mask carries none.
- Kind: unspecified
- Where: app/globals.css (.grain), components/Grain.tsx
- Verdict:

## A7
- Choice: New component `components/Grain.tsx`, a single aria-hidden div.
- Why: both the (site) layout and Storybook's decorator mount it. No manifest component existed.
- Kind: invented-component
- Where: components/Grain.tsx
- Verdict:

## A8
- Choice: The before-first-paint script is a plain inline `<script>` in the root layout `<head>`, with `suppressHydrationWarning` on `<html>`, and its text lives in `app/theme-script.ts` so a test can run it.
- Why: a plain script runs while the parser is still in the head. `next/script` strategies run after more of the page is parsed.
- Kind: unspecified
- Where: app/layout.tsx, app/theme-script.ts
- Verdict:

## A9
- Choice: Fonts come from `next/font/google` with `weight` arrays, `style: "normal"`, subset `latin`, no `axes` (so Archivo stays at regular width). The Next build writes 12 woff2 files, because next/font emits the latin, latin-ext and vietnamese subsets of each face. No request goes to another host from the built site.
- Why: criterion 10 lists weights and styles, not subsets. Only `latin` is listed so only that subset is preloaded.
- Kind: unspecified
- Where: app/fonts.ts
- Verdict:

## A10
- Choice: In Storybook the fonts load from Google's host (fonts.gstatic.com), which is how the nextjs-vite framework handles `next/font/google`. In the render harness that host is blocked, so shots show a fallback serif and mono, not Anton, Archivo and JetBrains Mono.
- Why: framework behavior, noted in the docs. Criterion 9 is about the built site and holds. Pass 2: not fixed. Showing the real faces in Storybook with no third-party host needs the font files inside the repo or a new dependency (for example `@fontsource/*` packages or committed woff2 files, loaded through `next/font/local` or a `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` module pointing at them). Both add binary files or dependencies the SPEC does not list, so this waits on the owner.
- Kind: unspecified
- Where: .storybook/preview.tsx
- Verdict:

## A11
- Choice: The Storybook preview decorator sets `data-theme` and a `dark` class on `<html>` from the Theme global, and mounts the grain layer when Grain is `on`. The `dark` class exists only so the render harness's default theme check passes. The harness rejects `data-theme` as the checked attribute.
- Why: the harness asserts a `dark` class unless told otherwise. Pass 2: it cannot be pointed at `data-theme` (the harness rejects that attribute by design), so the hook stays, with a comment saying it is harness-only.
- Kind: unspecified
- Where: .storybook/preview.tsx
- Verdict:

## A12
- Choice: Stories are Default, Focus and Grain off only. The states dark, dark override and light override are the theme axis of those shots: light shots are the light override, dark shots are the dark override. Storybook always sets `data-theme` explicitly, so "dark with no data-theme" (the OS-follow state) cannot be shot in it. Criterion 2 is covered by a CSS test.
- Why: the harness gives every target both themes, and a story-level Theme global would fight the harness's `globals=theme:` and be rejected as a mismatch.
- Kind: unspecified
- Where: stories/Tokens.stories.tsx, .atelier/render-plan.json
- Verdict:

## A13
- Choice: Shots came from the static Storybook build served by `--fixtures-dir storybook-static` with a made-up base URL, so no server was started.
- Why: nothing answers on localhost:6006 and the brief says not to start one.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict:

## A14
- Choice: (Pass 2: the swatches are now fixed small tiles per theme, "Ground: …" and "Type: …", with no theme-scoped panel and no ground painted on the page, so nothing hides the grain and everything starts on the left seam. The page has an Anton h1 "Tokens".) The Tokens page shows the swatches without hex labels, only the token names. Specimen words are "HEADING SIZE" and "AB" for Anton (so the 230px size fits at 375), plus sentences for Archivo and mono. Fixture-free.
- Why: no raw hex in components, and the page needs to fit 375px with no sideways scroll.
- Kind: unspecified
- Where: stories/Tokens.stories.tsx
- Verdict:

## A15
- Choice: Added `storybook-static/**` to the ESLint ignores and `/storybook-static/` to `.gitignore`.
- Why: lint read the build output and printed hundreds of warnings after `build-storybook`.
- Kind: unspecified
- Where: eslint.config.mjs, .gitignore
- Verdict:

## A16
- Choice: Vitest now includes `tests/site/**/*.test.ts` (one added entry on the existing include line). Named for the PR body because cms set that file up.
- Why: criterion 25 puts site tests there.
- Kind: unspecified
- Where: vitest.config.mts
- Verdict:

## A17
- Choice: `node_modules` held an older install, so `npm install` of the Storybook packages also brought in what the lockfile already listed. The lockfile diff is large because of that. Packages are pinned exact (`storybook` and `@storybook/nextjs-vite` 11.0.3, `@tailwindcss/vite` 4.3.3 to match the other Tailwind packages). `vite` 8.4.2 arrives as a peer, not a direct dependency.
- Why: the repo pins exact versions.
- Kind: unspecified
- Where: package.json, package-lock.json
- Verdict:

## A18
- Choice: The `Core task:` sentence names no control, but the walk starts at `/` of the static Storybook build, where the toolbar and the story iframe live. The done-when strings sit inside the story iframe, so the walker may not see them from the manager page.
- Why: noted so the walk result is read with that in mind.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict:

## A19
- Choice: Noticed, not done. `app/(site)/work/page.tsx` does not exist on this branch, only `work/[slug]/page.tsx`, so the SPEC's "two cms /work pages" is one file here. No change made.
- Why: cms lane.
- Kind: unspecified
- Where: app/(site)/work/
- Verdict:

## A20
- Choice: Noticed, not done. The direction's "no sample data" Never and the sample case studies under `content/` are cms lane and untouched.
- Why: out of scope.
- Kind: unspecified
- Where: content/
- Verdict:
