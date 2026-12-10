# Assumptions

## A1
- Choice: Storybook config and stories use the CSF 3 types (`Preview`, `StorybookConfig`, `Meta`, `StoryObj`), not CSF 4 (`definePreview`).
- Why: with no addons, the CSF 4 factory typed parameters, globals and args as `undefined` or `never` and failed `tsc`. Storybook 11 prints that CSF 3 will be removed later.
- Kind: unspecified
- Where: .storybook/preview.tsx, .storybook/main.ts, stories/Tokens.stories.tsx
- Verdict: right

## A2
- Choice: Tailwind runs in Storybook through `@tailwindcss/vite` added in `viteFinal`. The site keeps `@tailwindcss/turbopack`. Both read the same `app/globals.css`, so there is one token file.
- Why: the repo has no PostCSS config, which is what the Storybook Next.js docs assume for Tailwind.
- Kind: unspecified
- Where: .storybook/main.ts, package.json
- Verdict: right

## A3
- Choice: The one token file is `app/globals.css`: tokens, theme rules, `.seam`, the focus rule and `.grain`. Semantic aliases `--ground` and `--fg` swap per theme and feed `bg-ground`, `text-fg` through `@theme inline`.
- Why: the SPEC asks for one stylesheet and Storybook and the layout must import the same path.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A4
- Choice: (`--seam-count` is now `--seam-columns`, see A25.) Token names the SPEC did not name: `--rule-slab`, `--rule-outline`, `--rule-divider`, `--duration-pour`, `--ease-pour`, `--seam-columns`, `--color-seam`, `--type-*-min/max`, `--leading-*`, `--grain-*`. The type scale is min and max tokens, not clamp ramps.
- Why: the direction gives limits, not slopes, and inventing a fluid slope would be a new value.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A5
- Choice: (Superseded by A25: the owner chose 13 seams, both edges closed.) First build: `.seam` drew 12 equal columns with one 1px seam on each column's left edge, so the last column's right edge had no line.
- Why: criterion 7 says 12 equal columns. The direction says 12 lines dividing the width and every image starts and ends on a seam, which would need 13 lines for 12 columns or 11 columns for 12 lines. Noticed, not resolved: the owner should say which one.
- Kind: unspecified
- Where: app/globals.css (.seam)
- Verdict: right

## A6
- Choice: The grain layer is `position: fixed; z-index: -1` in the root stacking context, with the ground painted on `<html>`. Light fills it from Ink and multiplies, dark fills it from Poured grey and screens, both through one `--fg` fill. The tile is an inline SVG data URI (feTurbulence fractalNoise, 320px, stitched) used as `mask-image`.
- Why: (Pass 2: the ground is painted on `<html>` only, and a test fails if any other file paints it, because a box with its own ground would cover the grain. In full-page harness shots a fixed layer only covers the first 800px, so the lower part of a long shot shows no grain.) A negative z-index layer sits above the ground and below all in-flow type and images without touching their z-index. The SVG holds no color, so the mask carries none.
- Kind: unspecified
- Where: app/globals.css (.grain), components/Grain.tsx
- Verdict: right

## A7
- Choice: New component `components/Grain.tsx`, a single aria-hidden div.
- Why: both the (site) layout and Storybook's decorator mount it. No manifest component existed.
- Kind: invented-component
- Where: components/Grain.tsx
- Verdict: right

## A8
- Choice: The before-first-paint script is a plain inline `<script>` in the root layout `<head>`, with `suppressHydrationWarning` on `<html>`, and its text lives in `app/theme-script.ts` so a test can run it.
- Why: a plain script runs while the parser is still in the head. `next/script` strategies run after more of the page is parsed.
- Kind: unspecified
- Where: app/layout.tsx, app/theme-script.ts
- Verdict: right

## A9
- Choice: (Superseded by A10: fonts are committed files through `next/font/local`.) First build: fonts came from `next/font/google` with `weight` arrays, `style: "normal"`, subset `latin`, no `axes` (so Archivo stays at regular width). The Next build writes 12 woff2 files, because next/font emits the latin, latin-ext and vietnamese subsets of each face. No request goes to another host from the built site.
- Why: criterion 10 lists weights and styles, not subsets. Only `latin` is listed so only that subset is preloaded.
- Kind: unspecified
- Where: app/fonts.ts
- Verdict: right

## A10
- Choice: (Pass 3, replaces the earlier text.) Fonts are committed Latin-subset woff2 files in `app/fonts/`, loaded through `next/font/local` by both the site and Storybook, so no request leaves for another host and the shots show the real faces. All three came from Google Fonts' official Latin subsets (fonts.gstatic.com, fetched once): Anton 12 KB, Archivo 35 KB, JetBrains Mono 31 KB. The motion-lab copies were not used, because they are 57 KB and 92 KB, so not Latin-only. Archivo and JetBrains Mono are one variable file each (Google serves the same file for every weight), declared for weight 400 to 600 and 400 to 700. So the weights 500 and 650 or 500 to 700 exist inside the file but are never declared as other files. Archivo's width axis stays at its default, regular width. OFL texts: Anton and JetBrains Mono from motion-lab, Archivo from the upstream Omnibus-Type/Archivo repo. They are named `OFL-<Family>.txt` so the Size rule's `OFL*` glob leaves them out. motion-lab's `-OFL.txt` names would not match it. `app/fonts.ts` became `app/fonts/index.ts`.
- Why: framework behavior, noted in the docs. Criterion 9 is about the built site and holds. (Pass 2 note, since settled: the owner chose committed woff2 files, see A10.) At pass 2 this was not fixed: showing the real faces in Storybook with no third-party host needs the font files inside the repo or a new dependency (for example `@fontsource/*` packages or committed woff2 files, loaded through `next/font/local` or a `NEXT_FONT_GOOGLE_MOCKED_RESPONSES` module pointing at them). Both add binary files or dependencies the SPEC does not list, so this waits on the owner.
- Kind: unspecified
- Where: .storybook/preview.tsx
- Verdict: right

## A11
- Choice: The Storybook preview decorator sets `data-theme` and a `dark` class on `<html>` from the Theme global, and mounts the grain layer when Grain is `on`. The `dark` class exists only so the render harness's default theme check passes. The harness rejects `data-theme` as the checked attribute.
- Why: the harness asserts a `dark` class unless told otherwise. Pass 2: it cannot be pointed at `data-theme` (the harness rejects that attribute by design), so the hook stays, with a comment saying it is harness-only.
- Kind: unspecified
- Where: .storybook/preview.tsx
- Verdict: right

## A12
- Choice: Stories are Default, Focus and Grain off only. The states dark, dark override and light override are the theme axis of those shots: light shots are the light override, dark shots are the dark override. Storybook always sets `data-theme` explicitly, so "dark with no data-theme" (the OS-follow state) cannot be shot in it. Criterion 2 is covered by a CSS test.
- Why: the harness gives every target both themes, and a story-level Theme global would fight the harness's `globals=theme:` and be rejected as a mismatch.
- Kind: unspecified
- Where: stories/Tokens.stories.tsx, .atelier/render-plan.json
- Verdict: right

## A13
- Choice: Shots came from the static Storybook build served by `--fixtures-dir storybook-static` with a made-up base URL, so no server was started.
- Why: nothing answers on localhost:6006 and the brief says not to start one.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: right

## A14
- Choice: (Pass 2: the swatches are now fixed small tiles per theme, "Ground: …" and "Type: …", with no theme-scoped panel and no ground painted on the page, so nothing hides the grain and everything starts on the left seam. The page has an Anton h1 "Tokens".) The Tokens page shows the swatches without hex labels, only the token names. Specimen words are "HEADING SIZE" and "AB" for Anton (so the 230px size fits at 375), plus sentences for Archivo and mono. Fixture-free.
- Why: no raw hex in components, and the page needs to fit 375px with no sideways scroll.
- Kind: unspecified
- Where: stories/Tokens.stories.tsx
- Verdict: right

## A21
- Choice: Tailwind's palette is cleared with `--color-*: initial;` in `@theme`. A test compiles `app/globals.css` in process with `@tailwindcss/node` (first a transitive dependency of the two Tailwind plugins, now declared in package.json at 4.3.3 on the owner's call) and asserts `bg-white`, `text-black` and `border-red-500` produce nothing and the built CSS holds only the two hexes. It runs in about 100 ms with no build step. The source scan lives in `tests/site/literal-colors.ts` and has its own cases.
- Why: criterion 1 and 22.
- Kind: unspecified
- Where: app/globals.css, tests/site/tokens.test.ts, tests/site/literal-colors.ts
- Verdict: right

## A22
- Choice: The Tokens page titles are Anton 36px capitals with a 6px `.slab` rule above (new `.slab` class in the token file), captions stay mono. A "Rules" section shows the slab and divider.
- Why: the direction's heading rule and Never line.
- Kind: unspecified
- Where: stories/Tokens.stories.tsx, app/globals.css
- Verdict: right

## A15
- Choice: Added `storybook-static/**` to the ESLint ignores and `/storybook-static/` to `.gitignore`.
- Why: lint read the build output and printed hundreds of warnings after `build-storybook`.
- Kind: unspecified
- Where: eslint.config.mjs, .gitignore
- Verdict: right

## A16
- Choice: Vitest now includes `tests/site/**/*.test.ts` (one added entry on the existing include line). Named for the PR body because cms set that file up.
- Why: criterion 25 puts site tests there.
- Kind: unspecified
- Where: vitest.config.mts
- Verdict: right

## A17
- Choice: `node_modules` held an older install, so `npm install` of the Storybook packages also brought in what the lockfile already listed. The lockfile diff is large because of that. Packages are pinned exact (`storybook` and `@storybook/nextjs-vite` 11.0.3, `@tailwindcss/vite` 4.3.3 to match the other Tailwind packages). `vite` 8.4.2 arrives as a peer, not a direct dependency.
- Why: the repo pins exact versions.
- Kind: unspecified
- Where: package.json, package-lock.json
- Verdict: right

## A18
- Choice: The `Core task:` sentence names no control, but the walk starts at `/` of the static Storybook build, where the toolbar and the story iframe live. The done-when strings sit inside the story iframe, so the walker may not see them from the manager page.
- Why: noted so the walk result is read with that in mind.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict: right

## A19
- Choice: Noticed, not done. `app/(site)/work/page.tsx` does not exist on this branch, only `work/[slug]/page.tsx`, so the SPEC's "two cms /work pages" is one file here. No change made.
- Why: cms lane.
- Kind: unspecified
- Where: app/(site)/work/
- Verdict: right

## A20
- Choice: Noticed, not done. The direction's "no sample data" Never and the sample case studies under `content/` are cms lane and untouched.
- Why: out of scope.
- Kind: unspecified
- Where: content/
- Verdict: right

## A23
- Choice: The color scan takes the CSS named-color list from the `color-name` package (148 names), declared as a devDependency at 1.1.4, the version already in the lockfile, with `@types/color-name` for the type check.
- Why: the owner asked for the full list, generated and not hand-typed. Importing the list keeps it out of the repo and can't drift. Two devDependency lines beyond the SPEC's package.json scope.
- Kind: unspecified
- Where: tests/site/literal-colors.ts, package.json
- Verdict: right

## A24
- Choice: CSS system colors (`Canvas`, `CanvasText` and the like) are not in the scan. The Critic suggested them; the owner asked for the named-color list only.
- Why: kept to what was asked.
- Kind: unspecified
- Where: tests/site/literal-colors.ts
- Verdict: right

## A25
- Choice: `--seam-count` is renamed `--seam-columns` (still 12), since there are now 13 seams. The 13th is a second background layer on `.seam`, pinned to the right edge.
- Why: the owner's call for 13 lines with both edges closed. A token called count that held 12 would misstate the seams.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right

## A26
- Choice: Tokens page headings use `--leading-mast` (0.82). A two-line "Stacked statement" specimen was added at `--leading-statement` (0.9), since no heading on the page stacks.
- Why: the owner asked for 0.82, and 0.9 stacked. Without a stacked specimen the 0.9 would show nowhere.
- Kind: unspecified
- Where: stories/Tokens.stories.tsx
- Verdict: right
