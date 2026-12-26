# SPEC: Foundations: slab heading, index row, icon controls and theme switch (S4)

## Goal

Every later page build (home, /work, /contact) assembles from finished pieces: the slab heading, the index row with its fill, the icon button and links, and the theme switch. Bernardo can see and press each one in both themes in Storybook.

Core task: Switch the site to the dark look.
Core task done when: "Theme: dark"

Source of truth: `docs/direction.md`, and nothing else, for every value in this build, except the index row's type size, which takes `clamp(36px, 6vw, 96px)` from `docs/directions-round-1.html` on the owner's say-so.

Build order, on the owner's say-so: the theme switch and its before-paint moon come first. If the moon cannot sit at the correct end from CSS alone, before any script runs, the Builder stops and tells the owner before building the rest.

Servers: the Builder never starts Storybook or any other server. When Storybook first builds, the Builder gives the owner the command and the local link, and the owner starts it.

Icons: hand-drawn inline SVG, no icon dependency. The moon is ported from `~/LocalDev/priority-map-demo` (`index.html` and `styles.css`), which is read only.

## User and core tension

Bernardo, and the builders of S5 onward who assemble pages from these pieces. The tension: the direction gives two colors and no shadow, glow or blur, so every signal a control normally sends with color or depth (hover, focus, pressed, selected, current theme) has to be carried by the color trade, the 2px outline and the slab alone, and still be unmistakable.

Promises:

- My theme choice sticks: once I pick light or dark, every page and every reload honors it, with no flash.
- I can always see where I am with a keyboard: every control shows the 2px outline on focus, in both themes.
- Nothing moves unless I move it, and with reduced motion on, things just change instead of animating.

## Acceptance criteria

Slab heading

- [ ] 1. A slab heading shows its text in Anton capitals at the 36px heading minimum by default, larger only through a size prop, line height 0.82, flush left, with a 6px rule in the foreground color above it, the full width of its column.
- [ ] 2. The same component renders as `h1`, `h2` or `h3` by a prop, with the look unchanged, so a page heading and a section title are one piece.
- [ ] 3. The `.slab` class draws a 6px top rule in the foreground color across the full width of its element, trades color in dark, and a test fails if its width or color token changes.
- [ ] 4. A footer story shows `.slab` on a `<footer>` element holding one line of mono text. No footer component or footer content is built.
- [ ] 5. The Tokens page Rules section shows three labelled rules: slab 6px, outline 2px, divider 1px.

Index row

- [ ] 6. An index row is one link that fills its row: number in Anton, title in Anton capitals, year in JetBrains Mono, all at line height 1, with a 6px slab above it. The number and title share one size, `clamp(36px, 6vw, 96px)`; the year is 12px to 16px.
- [ ] 7. A list of rows has a slab above every row and one below the last row.
- [ ] 8. The number shows as two digits (`01`, `02`), taken from the row's position.
- [ ] 9. On pointer hover and on keyboard focus, a foreground-color fill rises from the row's bottom edge to its top edge in 320ms on `cubic-bezier(0.7, 0, 0.2, 1)`, both values read from the tokens. When the fill is complete, the number, title and year are in the ground color. The type color changes over the same 320ms.
- [ ] 10. When the pointer leaves or focus moves on, the fill drops back to the bottom edge in the same 320ms.
- [ ] 11. Under `prefers-reduced-motion: reduce` the fill and the type color change with no transition.
- [ ] 12. On keyboard focus the row also shows the 2px focus outline, outside the fill, in both themes.
- [ ] 13. The row is a plain link. No View Transition and no lift is added.
- [ ] 14. A title too long for one line wraps to further lines at line height 1, and the year stays on the first line's baseline at 768 and up, and sits under the title below 768.

Button, icon link and social row

- [ ] 15. A button shows an icon and a mono label inside a 1px foreground outline, at least 44px tall.
- [ ] 16. An icon-only link shows a 24px glyph inside a 44 by 44px hit area and takes its accessible name from a required label prop.
- [ ] 17. On hover, the button and the icon link trade the two colors (foreground fill, ground-color icon and label) with no transition.
- [ ] 18. On keyboard focus, both show the 2px outline in the foreground color in light and in dark, and a test compares the outline color with the token in each theme.
- [ ] 19. Four glyphs exist as inline SVG on a 24px grid: LinkedIn, GitHub, X and email, 1.5px stroke, no fill, colored by `currentColor`, hidden from screen readers.
- [ ] 20. The social row renders one icon link per entry in the site config, in the config's order, for any number of entries.
- [ ] 21. The site config is one file under `app/(site)/` holding GitHub `https://github.com/BernardoDesigns`, LinkedIn `https://www.linkedin.com/in/bernardodesigns/` and email `hello@bellwetherdesigns.io`. No component holds a URL or an address.
- [ ] 22. The X glyph is drawn now and shown in the social row story through a fixture entry, and is not in the site config.
- [ ] 23. Each social link's accessible name is the network's name ("GitHub", "LinkedIn", "Contact"), the email entry is a `mailto:` link, and links open in the same tab.

Theme switch

- [ ] 24. The switch is a button: a 34 by 19px pill with a 1px foreground outline and a ground-color track, holding one moon, inside a 44 by 44px hit area. The moon is ported from `priority-map-demo`.
- [ ] 25. In light the moon is filled and at the left end. In dark it is outlined and at the right end.
- [ ] 26. A click, a tap, Space or Enter sets the other theme: `data-theme` on `<html>` changes, and the storage key `theme` holds `light` or `dark`.
- [ ] 27. With storage blocked, the press still changes the theme for that page and throws no error. The choice then lasts for that page only, and the next load follows the OS setting with no flash.
- [ ] 28. On load the moon is already at the correct end, with a saved choice and with none (following the OS), and does not move. Its position comes from CSS reading the theme, not from script that runs after paint.
- [ ] 29. On a press the moon slides 15px to the other end while the filled and outlined moons crossfade, in 320ms on the token curve. Under reduced motion it changes ends with no slide and no crossfade.
- [ ] 30. The switch has `role="switch"` and the name "Dark theme". announced: "Dark theme, on" or "Dark theme, off" from the switch's own state, with no live region. focus: stays on the switch.
- [ ] 31. The switch story shows the text `Theme: light` or `Theme: dark`, and it matches after every press.

Carry-overs

- [ ] 32. Selected text shows on a foreground-color ground with ground-color text, in light and in dark.
- [ ] 33. Storybook sets `data-theme` and the font classes before a story's first paint, not in an effect after it.
- [ ] 34. The `dark` class stays in `.storybook/preview.tsx` as a documented harness shim: its comment cites the render README rule that rejects `data-theme` as the checked attribute, and a test fails if anything in `app/`, `components/` or `stories/` reads the class.

All pieces

- [ ] 35. Slab heading, index row, button, icon link, social row and theme switch each have a story, and each renders in both themes from the Theme global.
- [ ] 36. The literal-color test still passes, and a test fails if any transition or animation in `app/`, `components/` or `stories/` uses a duration or curve other than the two tokens.
- [ ] 37. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass, and `checks ok` passes on the PR.
- [ ] 38. On keyboard focus the theme switch shows the 2px outline around its 44 by 44px hit area, in light and in dark, checked against the token like 18.
- [ ] 39. With no entries, the social row renders nothing, not an empty list element. With no rows, the index list renders nothing, and what /work says in that case is left to the /work build.
- [ ] 40. The status file's Owed lines for S4 are closed and the size factor is recorded.

## States to cover

- default
- hover
- focus
- pressed
- selection
- reduced motion
- longest string
- one item
- many items
- empty

## Data to cover

- Longest realistic string: index row title, 71 characters, a stress fixture on the owner's say-so ("Redesigning the end-to-end onboarding experience for enterprise clinics"), plus the one-word title "Atlas"
- Counts: 0, 1 and many, where many means 8 rows for the index list, and 0, 1, 3 and 4 entries for the social row. Title and year are both required, so no field can be absent
- Fixture source: `content/case-studies/` for the shape (title string, year number), story fixtures for the values; real titles are checked in C10 when the Squarespace import lands

## Motion to cover

- slab-fill | state: hover | starts: hover on the index row | not filmable: the harness cannot film Storybook targets yet
- slab-fill-focus | state: focus | starts: press Tab on the index row | not filmable: the harness cannot film Storybook targets yet
- moon-slide | state: pressed | starts: click on the theme switch | not filmable: the harness cannot film Storybook targets yet
- moon-slide-key | state: pressed | starts: press Enter on the theme switch | not filmable: the harness cannot film Storybook targets yet

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Mounting the theme switch, the social row or any other piece on a public page; the top row, navigation and footer content
- The lift into the case study and any View Transition
- Any page design: home, `/work`, `/work/[slug]`, `/contact`
- `components/blocks/` (site lane from S5)
- The activity facade, the editor chrome and the real grain tile
- The cms lane: `lib/`, `app/api/`, `content/`, `proxy.ts`, `e2e/`, everything under `tests/` except `tests/site/`, the two `/work` page files and the root `SPEC.md`
- `~/LocalDev/priority-map-demo`, which is read only
- A fourth social link in the site config, and any icon dependency
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`

In scope outside the usual site files, on the owner's yes: `docs/atelier-status.md`, to close the four Owed lines this build pays and to record the size factor.

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new component is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest tests only, the pieces sit on no page so there is no e2e path
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: the pieces are mounted on no page, so there is nothing for a feature flag to hide
- G9 PR hygiene | exception: the spec file under docs/specs is left out of the count
- G9 PR hygiene | exception: one PR on the owner's say-so, the factor is 1.0 from S3's actual and the hard stop is 400 counted lines
- G10 Taste
- G11 Motion

G9: about 261 source lines (261 x 1.0). Stop and ask past 400.

The factor 1.0 is this project's own, from S3 (190 estimated, 183 actual), on the owner's say-so, in place of 1.88.

Tests: focus, press and storage behavior (criteria 18, 26, 27 and 38) are covered by Storybook play functions and harness shots, with no new test dependency. Vitest keeps the file-level checks under `tests/site/`.

Shots: the button, icon link and social row states are also shot at 2x, because icon and label alignment is judged by eye.

Hand check: Bernardo starts Storybook from the command the Builder gives him, presses the theme switch and hovers an index row once with Reduce motion off and once with it on. It needs only the existing `storybook` script.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Whether X comes back to the social row. Owner: Bernardo.
- Real case study titles against the 71-character stress fixture: checked in C10. Owner: Bernardo.
- The render harness cannot check `data-theme`, so the `dark` shim stays until Atelier changes (P3 in `portfolio-findings.md`). Owner: Bernardo.
