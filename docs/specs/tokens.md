# SPEC: Tokens, type, grain and Storybook (S3)

## Goal

Every later site build draws its colors, type, seams, slab weights, motion curve and grain from one set of tokens, and Bernardo can see all of them in both themes on one Storybook page.

Core task: Look at the tokens in the dark theme, then turn the grain off.
Core task done when: "Theme: dark" + "Grain: off"

Theme and Grain are Storybook toolbar globals that every story gets, and the Tokens page shows both as visible text.

Source of truth: `docs/direction.md`, and nothing else, for every value in this build.

Build order, on the owner's say-so: Storybook on the Next.js Vite framework with Tailwind 4 and `next/font` comes first. If that fails, or forces a second token file, the Builder stops and tells the owner before building the rest.

Servers: the Builder never starts Storybook or any other server. When Storybook first builds, the Builder gives the owner the command and the local link, and the owner starts it.

## User and core tension

Bernardo, and the builders of S4 onward who will reach for these tokens. The tension: the direction allows two colors and three faces with hard limits, and a token set has to be complete enough to build every launch page while offering nothing the direction forbids.

Promises:

- the theme never flashes on load (light/dark/override all set before first paint)
- No color exists outside the two tokens: no raw hex, rgb or named color anywhere in styles or components.
- Storybook and the site read the same token file, so what I see on the Tokens page is what ships.

## Acceptance criteria

Tokens and theme

- [ ] 1. One token stylesheet defines Poured grey `#D8D7D1` and Ink `#111110` in Tailwind 4 `@theme`, and those are the only two color values in the repo's styles and components.
- [ ] 2. With no `data-theme` on `<html>`, the two colors trade places when the OS asks for dark, and stay light otherwise.
- [ ] 3. `data-theme="dark"` on `<html>` gives the dark look when the OS asks for light, and `data-theme="light"` gives the light look when the OS asks for dark.
- [ ] 4. A script in the server-rendered `<head>` sets `data-theme` from the saved choice before first paint. It reads the browser storage key `theme`, accepts only `light` or `dark`, and otherwise sets nothing. With storage blocked it throws no error.
- [ ] 5. The same stylesheet has tokens for the seam grid (12 columns, 13 seams) and its seam color (Ink at 9 percent), for rule weights of 6px (slab), 2px (focus and selection outline) and 1px (divider and outline), and for the 320ms duration and `cubic-bezier(0.7, 0, 0.2, 1)`.
- [ ] 6. `atelier.motion.json` holds exactly that one duration and one curve, and a test fails if it and the stylesheet disagree.
- [ ] 7. A seam class draws 13 seams across the content width, top to bottom of its element: 12 equal columns with a seam on each column's left edge and one more on the content's right edge, so both outer edges are closed.
- [ ] 8. Every interactive element gets a 2px Ink focus outline on keyboard focus, from one global rule.

Type

- [ ] 9. Anton, Archivo and JetBrains Mono are committed woff2 files, only the weights in criterion 10 and the Latin subset, loaded through `next/font/local` and used by both the site and Storybook. Each family's OFL license file is committed beside its font files. Neither the built site nor Storybook requests a font from another host.
- [ ] 10. Three Latin-subset upright woff2 files load, plus Archivo Italic for `em` in reading text, which is preloaded on case study routes only (amended 2026-12-11 by `docs/specs/real-italics.md`; it read "no italic"); Archivo and JetBrains Mono may be variable files limited by font-weight ranges 400-600 and 400-700.
- [ ] 11. The type scale tokens carry the direction's limits. Anton: the mast at 13.5vw between 64px and 230px, headings at 36px or larger, line heights 0.82, 0.9 and 1. Archivo: 16px to 22px, and 22px to 32px for the home sentence. JetBrains Mono: 12px to 16px.

Grain

- [ ] 12. The grain is one fixed layer the size of the viewport, above the ground and below all type and images, and it takes no pointer events.
- [ ] 13. It uses a 320px fractal noise tile, multiplied at 14 percent in light and screened at 10 percent in dark.
- [ ] 14. The tile carries no color of its own: it masks a layer filled from the Ink or Poured grey token.
- [ ] 15. The grain shows on every page under `app/(site)` and on nothing outside it. `app/page.tsx` moves to `app/(site)/page.tsx`, a new `app/(site)/layout.tsx` mounts the grain, and the two cms `/work` pages still build with no change to their files.

Storybook

- [ ] 16. `npm run storybook` and `npm run build-storybook` exist, on the Next.js Vite framework.
- [ ] 17. Storybook's preview imports the same token stylesheet the site's layout imports, and a test fails if the two paths differ.
- [ ] 18. The toolbar has two globals on every story: Theme (light, dark) and Grain (on, off), defaulting to light and on.
- [ ] 19. The Tokens page shows both colors as swatches in the light theme and in the dark theme, a specimen of each face at its smallest and largest size and each allowed weight, the 13 seams, and the grain.
- [ ] 20. The Tokens page shows the text `Theme: light` or `Theme: dark`, and `Grain: on` or `Grain: off`, matching the toolbar. On a toolbar change, announced: nothing, focus: stays on the toolbar control.
- [ ] 21. Stories may use fixture data. The direction's "no sample data" Never applies to the public site only.

Checks

- [ ] 22. A test fails on any literal color value (hex, `rgb()`, `hsl()`, a named color) used for styling in a stylesheet or component under `app/`, `components/`, `.storybook/` or `stories/`, or in any `*.stories.*` file, outside the two token definitions. `transparent`, `currentColor`, `inherit`, and `color-mix()` or relative colors built from the two tokens are allowed. A hex written as visible label text on the Tokens page (a swatch caption) is allowed and does not trip the test.
- [ ] 23. The CI installer has been re-run with `--force`, and `.github/workflows/checks.yml` has a storybook row.
- [ ] 24. `npm run typecheck`, `lint`, `test`, `build` and `build-storybook` pass, and `checks ok` passes on the PR.
- [ ] 25. Site-lane tests live under `tests/site/` and check only site-lane files (tokens, styles, Storybook). One new line in the Lanes section of `AGENTS.md` says so, and everything else under `tests/` and `e2e/` stays cms.

## States to cover

- default
- focus
- dark
- dark override
- light override
- grain off

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The theme switch itself, its moon and its motion (S4). The 320ms curve is a token here and gets its first real use in S4.
- Any page design: home, `/work`, `/work/[slug]`, `/contact`, navigation and footer. `app/(site)/page.tsx` moves and keeps its current content.
- Styling `components/blocks/` (site lane from S5)
- The activity facade, its level tints and its GitHub data
- The slab fill, the case study lift, View Transitions and any scroll-driven sequence
- The editor chrome and `/edit`
- The real grain tile baked from the sketchbook scan. This build ships the stand-in.
- The cms lane: `lib/`, `app/api/`, `content/`, `proxy.ts`, `e2e/`, everything under `tests/` except `tests/site/`, the root `SPEC.md`, and the contents of the two `/work` page files
- shadcn/ui and any component beyond the grain layer and the Tokens page

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`

In scope outside the usual site files, on the owner's yes: `AGENTS.md` (the one Lanes line), `atelier.motion.json`, `.github/workflows/checks.yml` (written by the installer, never by hand), `package.json` and the lockfile (Storybook and its Vite Tailwind plugin), and `vitest.config.mts` for one include line at most, named in the PR body because cms set that file up.

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, this build creates the first tokens
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest tests only, the Tokens page has no flow for an e2e path
- G5 Accessibility
- G6 Visual | exception: the theme states are the light and dark axis, so each state is shot once in its own theme at 375, 768 and 1280
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: tokens and fonts cannot sit behind a feature flag
- G9 PR hygiene | exception: the lockfile and the spec file under docs/specs are left out of the count
- G9 PR hygiene | exception: one PR on the owner's say-so, the hard stop is 400 counted lines in place of 350
- G10 Taste
- G11 Motion

G9: about 357 source lines (190 x 1.88). Stop and ask past 400.

Font binaries and license text stay out of the size count: the Size rule already leaves out `OFL*` files, and woff2 files are binary and add no lines.

The factor 1.88 is this project's motion-lab median, on the owner's say-so, in place of 1.4. If the counted lines pass 400, the Builder stops and proposes this split: PR 1 Storybook on the real stack with the two colors, the fonts, the Theme global and the first Tokens page; PR 2 the before-first-paint script, the remaining tokens, the grain and the rest of the Tokens page.

Hand check: Bernardo looks at the grain at 14 and 10 percent on the first render and says whether the strength holds. It needs the `storybook` script this build adds, started by Bernardo from the command the Builder gives him.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover: not applicable, no motion
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- The real grain tile: waits on the sketchbook scan. Owner: Bernardo.
- Whether 14 and 10 percent hold: decided at the hand check. Owner: Bernardo.
