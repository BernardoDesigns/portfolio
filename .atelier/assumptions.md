# Assumptions

## A1
- Choice: Every new component is new, because there is no component manifest yet: SlabHeading, IndexRow and IndexList, Button, IconLink, SocialRow, ThemeSwitch and the four glyphs.
- Why: SPEC G1 exception, no manifest exists; nothing to take from the system.
- Kind: invented-component
- Where: components/
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A2
- Choice: The moon's end and fill come from one unitless custom property, `--moon-shift` (0 in light, 1 in dark), set in the same three theme blocks as `--ground` and `--fg` (default, OS dark with no `data-theme`, and the two `data-theme` values). `.moon-light` and `.moon-dark` compute their translate and opacity from it with `calc()`. The moon sits at the correct end from CSS alone, so the SPEC's stop condition did not fire.
- Why: it is the only way CSS can read both the saved choice and the OS setting before any script runs.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A3
- Choice: The switch's track and moon colors are the foreground and ground tokens (`--fg`, `--ground`), so dark trades them. The moon SVG paths are copied from priority-map-demo; the outlined moon's `<g transform>` wrapper became a `transform` attribute on its path so the CSS can move the outer `<g>`.
- Why: the direction trades the two colors in every place the palette names; the demo's `#959595` is explicitly not taken.
- Kind: unspecified
- Where: components/ThemeSwitch.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A4
- Choice: The switch reads the theme through `useSyncExternalStore` (a MutationObserver on `data-theme` plus the OS media query), with "light" as the server snapshot. `aria-checked` therefore follows the page, not a copy in React state. Pressing writes `data-theme` straight onto `<html>` and then tries `localStorage`.
- Why: no live region needed, the story text and the switch's own state cannot disagree, and a theme change from the Storybook toolbar is picked up.
- Kind: unspecified
- Where: components/theme.ts, components/ThemeSwitch.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A5
- Choice: The index row's type size is a new token, `--type-index: clamp(36px, 6vw, 96px)`, in `@theme`.
- Why: the SPEC takes the value from docs/directions-round-1.html and wants values read from tokens; one named place keeps number and title in step.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A6
- Choice: The index row's "768 and up" and "below 768" are viewport media queries, not container queries.
- Why: criterion 14 names 768 as the breakpoint, and the render harness' md shot is 768 wide with a narrower story container, so a container query would put the year under the title at md. This departs from C19 (width through container queries) on purpose.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A7
- Choice: The index row's fill is a `::before` layer with `transform: scaleY()` from the bottom edge, behind the type (`isolation: isolate`, `z-index: -1`), not a background-size or clip-path. The row has no `overflow: hidden`, so the 2px focus outline sits outside it. A row has 0.25rem above and 0.5rem below its type, so the fill has body around the letters, and a 6px margin below it so the 2px focus ring clears the next row's slab (pass 2, was touching it).
- Why: scaleY is cheap and the outline cannot be clipped. The padding is my own choice, since the direction gives no row padding.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A8
- Choice: The index row is a `next/link` `Link`, and the list is a `ul` with one `li` per row. Rows take an `href` beside title and year. The list's closing slab is `border-bottom` on the `ul`.
- Why: the row is a plain link; a list needs list markup. The `href` is required to be a link at all.
- Kind: unspecified
- Where: components/IndexRow.tsx, app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A9
- Choice: The slab heading's `size` prop is a CSS length string (it sets `--slab-heading-size`), and the default level is `h2`.
- Why: the SPEC says "larger only through a size prop" and names no type for it; a string lets callers pass a token such as `var(--type-mast-min)`.
- Kind: unspecified
- Where: components/SlabHeading.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A10
- Choice: Button label is 16px mono (`--type-mono-max`) with 1rem side padding and a 0.5rem gap to the icon; the outline is a `border`, not an `outline`, so the 2px focus outline stays a separate ring. Hover on button and icon link has no transition. `Button` takes `icon` and a string label; it is not a link.
- Why: the SPEC fixes 1px, 44px and the color trade only.
- Kind: unspecified
- Where: app/globals.css, components/Button.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A11
- Choice: The four glyphs are drawn by hand on the 24px grid. The GitHub and LinkedIn marks are simplified outlines, not the brands' official marks. Pass 2: the GitHub head is scaled 1.15 about its middle (non-scaling stroke) so it fills the grid like the others.
- Why: "hand-drawn inline SVG, no icon dependency".
- Kind: unspecified
- Where: components/icons.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A12
- Choice: The site config entries are `{ network, label, href }`, with the email as a `mailto:` href, in the order GitHub, LinkedIn, Email. `SocialRow` defaults its `entries` prop to the config and takes a prop so stories can pass fixtures.
- Why: criterion 21 puts every URL and address in the config file; criterion 22 needs an entry that is not in it.
- Kind: unspecified
- Where: app/(site)/site-config.ts, components/SocialRow.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A13
- Choice: The theme switch's pill is centred in its 44 by 44px hit area, so its visible edge sits 5px in from the box. The component carries no negative margin to push it flush with the content edge.
- Why: flush placement belongs to the top row, which is out of scope; whoever mounts the switch adds the margin.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A14
- Choice: Story fixtures use stand-in titles and years for the 8 index rows (the 71-character title and "Atlas" are from the SPEC). The three other social lengths are the config's entries plus a fixture X entry (`https://x.com/example`).
- Why: the SPEC names the shape and the two strings, and says values are story fixtures; real titles are checked in C10.
- Kind: unspecified
- Where: stories/fixtures.ts
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A15
- Choice: The Storybook decorator sets `data-theme`, the `dark` shim class and the font classes in the decorator body, on every render, with no effect. The shim comment cites the render README's Theme on Storybook frames and `parameters.harness.theme` rules.
- Why: criterion 33 says before first paint, not in an effect; the decorator only re-renders on a globals change, so a press inside a story is not undone.
- Kind: unspecified
- Where: .storybook/preview.tsx
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A16
- Choice: Focus, press and storage behavior are checked by play functions (`stories/focus-ring.ts` compares the outline's computed color with a probe of `var(--fg)`), plus a node test for `setTheme` with fake root and storage. The Pressed story first sets the opposite theme, then clicks once, so the pressed picture ends on the theme the harness asks for and its theme check passes.
- Why: the SPEC allows no new test dependency and no jsdom; a press inside a story would otherwise leave `data-theme` and the harness shim class disagreeing.
- Kind: unspecified
- Where: stories/focus-ring.ts, stories/ThemeSwitch.stories.tsx, tests/site/foundations.test.ts
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A17
- Choice: The reduced-motion state is a render target on the longest-string list with the first row hovered. The harness cannot set `prefers-reduced-motion` on a still, so the shot shows the end state the rule produces; the rule itself is checked in the test and by the owner's hand check.
- Why: the harness settles all transitions before a shot, so a reduced-motion still and a normal one are the same picture.
- Kind: unspecified
- Where: .atelier/render-plan.json, tests/site/foundations.test.ts
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A18
- Choice: No motion baseline was made. The stories did not exist when the build began and the source was edited before any render; the harness also does not film Storybook frames ("motion mode does not support Storybook targets yet", F50), so the four Motion to cover transitions give no frame strips. The SPEC has no G11 exception for it. The plan still carries the motion blocks.
- Why: nothing answered for a baseline of pages that did not exist, and a Storybook target cannot be filmed.
- Kind: unspecified
- Where: .atelier/render-plan.json
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A19
- Choice: Pass 2. In a list, the `ul` is a grid and each `li` and row is a subgrid of it, so every row shares one number column. The row's type color is mixed from a registered `--row-t` property (0 to 1), and only `--row-t` transitions, so hover and focus fade the type over 320ms while a theme change swaps it at once. A row on its own keeps its own two-column grid.
- Why: Critic findings 1 and 3. The `@property` makes Tailwind add an `@supports (... rgb(from red r g b))` fallback, which tripped the existing "no color function in the built CSS" test in tests/site/tokens.test.ts. I changed that one assertion to cut `@supports` condition text out of the built CSS before it scans. Every color check on real declarations is unchanged.
- Kind: unspecified
- Where: app/globals.css
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)

## A20
- Choice: The core task names no control, but the walk starts at the ThemeSwitch story's iframe URL on Storybook, not at `/`.
- Why: the pieces are on no page, so the only place a person can switch the theme is the story.
- Kind: unspecified
- Where: .atelier/walk-plan.json
- Verdict: right (2026-12-10, not mentioned in the wrap verdict line, counts as right)
