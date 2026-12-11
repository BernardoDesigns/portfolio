# SPEC: Block visuals, part 2: Video, BeforeAfter, Quote values and the /work separator (S6)

## Goal

A visitor can play a case study's video without the page jumping, and drag or key a before and after comparison to see what changed, in both themes, and a loop video plays as the visitor scrolls to it and stops when they pause it or scroll away. Bernardo can type a quote's attribution and role on the editor canvas without a crash, and the /work list reads title, separator, year.

Core task: Compare the old entry screen with the new one, then leave only the new one showing.

The walk runs on the BeforeAfter story with the field-notes sample pair. There is no done-when line: no text on the screen changes when the slider reaches its end, so the end position is criterion 17 and 18.

Source of truth: `docs/direction.md` for every value in this build, plus the values the owner agreed in the criteria below.

Servers: the Builder never starts Storybook or any other server. The owner starts Storybook from the command the Builder gives him.

## User and core tension

A visitor sizing up Bernardo's work, usually a hiring lead or a peer, skimming first and reading second. The tension: video and a drag slider are the first things on a case study page that move and need controls, on a direction where nothing moves on its own and the frame stays Poured grey and Ink. The controls have to be findable at a glance and usable by keyboard, without sitting on top of the work they show.

The content wins over the control: a handle or a play button never hides more of the image than it needs to.

Promises:

- Poster and player share one aspect box (no jump on play)
- the person's pause sticks
- reduced motion = poster only

## Acceptance criteria

Video

- [ ] 1. Poster and player share one box: the poster stays mounted and sets the box's shape from its own `width` and `height`, and the iframe sits over it. The box's height is the same before and after Play, 0px difference, at 375, 768 and 1280, measured by a story play function.
- [ ] 2. The box spans all 12 columns with both edges on seams, at every width.
- [ ] 3. The play control and the loop toggle render through `Button` with a glyph and the label. Labels stay "Play video" and "Pause video".
- [ ] 4. `components/icons.tsx` gains a Play, a Pause and a slider grip glyph (two chevrons, one pointing left and one right), on the same 24px grid and 1.5px stroke as the others.
- [ ] 5. The button sits inside the box, inset from the box's left and bottom edges by `clamp(12px, 1.5vw, 24px)`, the gallery gap, on a ground-color fill so it reads on any poster. On the player facade its hit area covers the whole poster. On a loop the hit area is the button only.
- [ ] 6. Player mode: pressing Play swaps in the player. announced: the iframe's title, which is the caption or "Video". focus: lands on the iframe.
- [ ] 7. Loop mode: pressing the toggle pauses or plays. announced: the button's new name. focus: stays on the toggle.
- [ ] 8. A loop plays once at least half of it is in view and the visitor has scrolled, pointed or pressed a key. In view on load, it waits for that first input. It pauses when it leaves view. Paused by the visitor, it stays paused until they press Play. `loop-playback.ts` is unchanged.
- [ ] 9. Under reduced motion a loop is the poster alone: no iframe, no toggle. Player mode is the same under reduced motion: it plays only on a press.
- [ ] 10. The caption is set like an image caption: JetBrains Mono, 12 to 16px, under the box on its left seam. No caption, no gap.
- [ ] 11. No filter, blend, tint or opacity is applied to the poster in either theme.

BeforeAfter

- [ ] 12. Both images sit in one box with the same left and right edges, both on seams. The box spans all 12 columns and takes the before image's shape. If the after image has another shape it is cropped to fit with `object-fit: cover`, centered.
- [ ] 13. The slider is a native range input, 0 to 100, laid over the box. Its value is the divider's distance from the left edge in percent. The before image shows left of the divider, the after image right of it.
- [ ] 14. The divider follows the pointer during a drag, with no easing and no transition, and holds where it is released. A press anywhere on the box moves the divider there. The pointer shows grab at rest and grabbing while held, as `conventions.md` asks of draggable surfaces. A vertical swipe on touch still scrolls the page.
- [ ] 15. Keys: Left and Right move 5, Page Up and Page Down move 25, Home and End go to 0 and 100.
- [ ] 16. The handle is always visible: a 2px foreground line the box's full height with a 1px ground line each side, and a 44px square grip in the ground color with a 1px foreground outline and the slider grip glyph. Under pointer or focus the grip trades the two colors. On keyboard focus it shows the global 2px outline.
- [ ] 17. At value 0 only the after image shows. At 100 only the before image shows. The handle stays fully inside the box at both ends.
- [ ] 18. The slider's spoken value is "Before N percent, after M percent", and at the ends "After only" and "Before only". Its name is "Before and after". announced: the spoken value on every change. focus: stays on the slider.
- [ ] 19. The whole block is a group, labelled "Before and after comparison".
- [ ] 20. The two labels are mono captions under the box: the before label starts on the box's first seam and the after label on its seventh, the box's middle, both flush left, each wrapping inside its 6 columns. An empty label shows nothing. Two empty labels leave no gap.
- [ ] 21. The server render opens at `startPosition`, rounded to a whole percent, picked by a class.
- [ ] 22. While dragging or keying, the script sets one custom property on the box at runtime to carry the position. This is the one stated exception to the classes-only rule: the server markup has no `style` attribute and the test checks the server render, and the live DOM carries the property once the slider has moved.
- [ ] 23. No filter, blend, tint or opacity is applied to either image.

Quote

- [ ] 24. `attribution` and `role` each accept a string or an element. A string is trimmed and dropped when empty, as today. An element is rendered as given, never trimmed, and counts as present.
- [ ] 25. With two parts, ", " sits between them. For string values the markup is exactly today's, and the cms Quote test passes unchanged.
- [ ] 26. The widening is in `Quote.tsx` only. The schema and `lib/puck/` are not touched.

/work list

- [ ] 27. A separator shows between title and year, by CSS only, on the year span's `::before`: its content is a slash and one space, with empty alternative text so a screen reader does not read it. The space the markup already has sits before it.
- [ ] 28. `app/(site)/work/page.tsx` is not edited. If no selector can reach that span without also hitting another page, the Builder stops and says so.

Everything

- [ ] 29. No block renders a `style` attribute on the server, and `tests/site/blocks.test.ts` now includes Video and BeforeAfter in that check.
- [ ] 30. No style rule for Video or BeforeAfter declares a transition or an animation, and the S5 test for that covers them.
- [ ] 31. Every color in the new styles comes from `--fg`, `--ground` or the seam token.
- [ ] 32. Video (player facade, loop waiting, loop playing, loop paused, reduced motion, no caption) and BeforeAfter (start, both ends, focus, empty labels) each have stories in both themes. Quote gains a story with element values. The full case-study story gains both blocks.
- [ ] 33. `docs/direction.md` gains two lines in its Light and motion notes: "A loop video plays only while at least half of it is in view and after the visitor's first scroll, pointer or key input, so one in view on load waits; it pauses when it leaves view, a pause by the visitor holds until they press Play, and under prefers-reduced-motion it is its poster alone." and "A before and after divider follows the pointer with no easing, and steps on a key with no travel." Its palette gains places: Ink gains "the before and after handle's line and its grip's outline"; Poured grey gains "the video button's fill, the before and after grip, and the 1px lines beside the handle's line".
- [ ] 34. `docs/atelier-status.md` moves its Next line on and gains the Owed line named under the hand checks.
- [ ] 35. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.

## States to cover

- default
- hover
- focus
- player facade
- loop waiting
- loop playing
- loop paused
- reduced motion
- slider start
- slider at 0
- slider at 100
- quote with element values
- work list separator
- full case study
- longest string
- missing optional fields

## Data to cover

- Longest realistic string: stand-ins on the owner's say-so, checked against real values when the C10 import lands. Video caption, the S5 stress caption at 140 characters (the sample's own is 78). Attribution, 29 characters, and role, 43 characters, the S5 values, passed once as strings and once as elements. /work title, 71 characters, the S5 longest title, so the separator is seen after a wrapped title, on two rows in its story, which is enough since no block here holds a list. BeforeAfter labels, a marked stand-in pair of about 30 characters each, written by the Builder in the style of "Before the redesign, March 2023", so the two captions are seen at 375
- Missing optional fields: Video caption and hash absent. BeforeAfter labels empty, one and both. Quote with attribution only, role only, and neither. Nothing shows in their place and no gap is left
- Mismatched shapes: a BeforeAfter pair where the after image has a different shape, to show the centered crop, built from two existing files in `public/samples/` with no new image
- Fixture source: `lib/content/schema.ts` for the shape and `content/case-studies/sample-field-notes.json` for the base values, which stands as a placeholder on the owner's word, with the stress values and a loop-mode Video in `stories/fixtures.ts`

## Motion to cover

- drag-divider | state: slider start | starts: drag the comparison slider
- key-divider | state: slider start | starts: press ArrowRight on the comparison slider
- play-swap | state: player facade | starts: click on Play video
- loop-start | state: loop waiting | starts: scroll to the loop video | not filmable: the picture plays inside Vimeo's cross-origin frame

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- The case study headline treatment, and the lift into the header wall
- The editor chrome, and how blocks look inside the Puck editor
- Making Quote's attribution and role inline fields in `lib/puck/config.tsx` (the cms lane's follow-up, once this lands)
- `app/(site)/work/page.tsx`, and any restyle of /work beyond the separator
- In `components/blocks/Video.tsx`: the playback logic and the player URLs. Its render markup may change (the poster mounted under the player in both modes, the box, the Button swap). `components/blocks/loop-playback.ts` is not touched
- The content JSON in `content/` and the schema. `aspect`, `focalPoint` and `next/image` stay unused
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/edit/`
- `app/edit/`

In scope outside the usual site files, on the owner's yes:

- `docs/direction.md`, for the motion notes and the palette places (criterion 33)
- `docs/atelier-status.md`, for the Next line and the Owed line (criterion 34)

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class and the three new glyphs are listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G9 PR hygiene | exception: the spec file under docs/specs is left out of the count
- G10 Taste
- G11 Motion

G9: about 155 source lines (155 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3, on the owner's say-so. The cap is 400. The estimate is BeforeAfter about 85, Video markup about 40, glyphs about 15, Quote about 15.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (the existing script, port 6006), flips the Theme global, resizes through 375, 768 and 1280, drags and keys the slider, and presses Play. It needs nothing new.
- The loop, in the Storybook loop story, in a real browser, one pass: it plays on scroll-in after the first input, pauses out of view, a pause sticks, and the box does not jump. This folds in the loop check owed from PR #13. It needs a network that reaches Vimeo. The Owed line in `docs/atelier-status.md` reads: "Loop video hand check on the Vercel preview once a published case study has a loop."
- The Vercel preview from the PR: `/work/sample-field-notes` for the player video and the slider, and `/work` for the separator. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Real longest values against the stand-ins (video caption, BeforeAfter labels, attribution, role): checked at the C10 import. Owner: Bernardo.
- Making Quote's attribution and role inline fields in `lib/puck/config.tsx`, once this lands. Owner: cms window.
- If no CSS selector reaches the /work year span safely, cms adds a class. Owner: Bernardo, then cms.
- Whether a 12-column video (about 756px tall at full width) is too tall on a laptop: judged at the hand check. Owner: Bernardo.
