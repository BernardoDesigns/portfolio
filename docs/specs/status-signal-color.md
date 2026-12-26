# SPEC: Status signal color (Marking pink)

## Goal

In the dark theme the Ink Publish fill melts into the Ink page, so the page tools pill seems to end at "Try again", and the status chip's dot says nothing a glance can read. Bernardo ruled on Dec 13, 2026: one new color, Marking pink #FF2E88, in the editor chrome only, the same hex in both themes, on two places. Publish wears it as its fill, and the Live dot wears it. Every other status reads by the dot's shape, in the pill's type color.

Core task: none, visual-only

Proof: the render shots under `.atelier/renders/status-signal-color/` show the chip in every state and Publish ready, publishing and disabled, light and dark, at 375 and 1280; `npm test` passes, including a `tests/site/` check that `#ff2e88` appears only as the `--color-signal` token and that only Publish and the Live dot use it; the story plays are recorded in `.atelier/plays.txt`.

Source of truth: `docs/direction.md` for every value, as amended by this build.

Servers: a build may start its own Storybook from this worktree in the background on a spare port (not 6006) only while taking proof shots, and stops it after, by its own process id (Bernardo's ruling, Dec 13). The Builder does not start it; the parent session does and passes the port.

## User and core tension

Bernardo, editing a case study on /edit, in either theme. The tension: Publish and a live page have to be seen at a glance, while the public site stays two-tone and the chrome keeps its restraint, so the pink goes on two places and nowhere else.

Promises:

- the publish button being black gets lost in the dark theme, so I can see it clearly
- green is obvious for live, but in Marking pink #FF2E88
- one signal: colour only on Publish and the Live dot

## Acceptance criteria

- [ ] 1. `app/globals.css` declares one new token, `--color-signal: #ff2e88`, the same value in the light and the dark theme and in both `data-theme` overrides. No other place in the code writes `#ff2e88` or any other new hue. A `tests/site/` check asserts both.
- [ ] 2. `docs/direction.md` has a palette line `- #FF2E88 Marking pink | only on: the Publish button's fill, the Live dot (the same pink in both themes)`. The Never line becomes: no hue anywhere except Marking pink in the editor chrome, so the public site stays two-tone, with no GitHub green in the activity facade, no blue link and no red error. The words "green saved state" go. The "dark theme trades the two colors" line says Marking pink does not trade. Publish's places move from the Poured grey line (its full fill) and the Ink line keeps type on Publish's fill.
- [ ] 3. An enabled Publish, in both themes, is a Marking pink fill with its label in Ink at 700 (5.4:1), and a 1px ring in the pill's type color at its edge (Poured grey in light, Ink in dark), so its edge reads on the Poured grey pill in dark.
- [ ] 4. Publish under the pointer, held down and focused keeps today's rules: the hover trade, the 2px held ring 4px inside its edge, and an Ink focus ring 4px inside its edge on the pink, each with 3:1 or more against the pink fill.
- [ ] 5. A disabled Publish (publishing, live, or `canPublish` false) is as today: no fill, its label at 40 percent inside a 1px outline. No pink.
- [ ] 6. The chip's dot is 10 by 10px, one shape per state, in the pill's type color: Saving is a hollow ring with a 2px edge; Saved · draft and Unpublished changes are a solid dot; Publishing is a dashed 2px ring, shown whenever the chip's `publishing` prop is true, whatever the status. Live is a solid Marking pink dot with a 1px ring in the pill's type color. Not saved keeps today's Ink error glyph and no dot.
- [ ] 7. Under 768px, where the dot is the whole chip, the four dot shapes (ring, solid, dashed ring, pink) are told apart in the 375 shots at 1x. Only the dashed ring moves: it turns while publishing (Bernardo, Dec 26, 2026), and holds still under Reduce Motion. No dot pulses or fades.
- [ ] 8. The status words and the chip's accessible name are unchanged for every state, and the polite live region still says a change of status once. No change in `lib/`.
- [ ] 9. Stories show the chip in each state (saved, saving, unpublished, publishing, live, error) and the page tools open with Publish ready, publishing and disabled, each in light and dark, and their plays check the dot's shape by a `data-shape` attribute on the dot.
- [ ] 10. `typecheck`, `lint` and `test` pass.

## States to cover

- saved draft
- saving
- unpublished
- publishing
- live
- error
- publish ready
- publish disabled
- publish hover
- publish focus
- dark
- phone width

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

`.atelier/renders/remove-floating-bar/default.light.lg.png`, `default.dark.lg.png` and `whole-controls.dark.lg.png` (the melting Publish), as rendered on main. Bernardo's pick: option C on the editor canvas, https://claude.ai/artifact/JjsFQY1Ea42wL8SHwa4Tbk, redrawn in Marking pink, with the "Same pink, thin Ink ring" card ruling.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Any status the cms does not send today: no new status, no "Build failed", no change to the status words
- The public site: no pink outside the editor chrome
- The pointer menu's element tools, the page menu, the picker and the popover
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/`
- `app/edit/`

In scope outside the usual site files, on the owner's yes:

- `docs/direction.md`, the palette, Never and editor chrome lines named in criterion 2
- `docs/atelier-status.md`, updated at wrap

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new file and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G10 Taste

G9: about 40 source lines (40 x 1.0); most of the change is CSS, stories, tests and the direction file, which do not count. Stop and ask past 350.

Riskiest slice: criteria 3 and 4. Why riskiest: the pink fill has to keep every hover, held and focus ring readable in both themes, and the existing Publish rules trade fills against the pill.

The factor 1.0 is this project's own, from S3.

Hand checks:

- Storybook: Bernardo opens the status chip and page tools stories, light and dark, at 375 and 1280, and sees Publish clearly in dark.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None. "Build failed" has no state today; it is listed under Out of scope and owed to the cms lane if it is wanted.
