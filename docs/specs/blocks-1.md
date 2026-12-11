# SPEC: Block visuals, part 1: the case study header and eight content blocks (S5)

## Goal

A visitor can read a case study as a finished, board-formed page: the header and eight content blocks carry the direction's type, seams and slabs in both themes. Bernardo can check each block alone and the full stack in Storybook, and on the Vercel preview of `/work/sample-clinic-scheduling`. Video and BeforeAfter stay bare for part 2.

Core task: none, visual-only
Proof: `npm run test` passes `tests/site/blocks.test.ts`, and the full case-study story renders in light and dark at 375, 768 and 1280

Source of truth: `docs/direction.md` for every value in this build, plus the values the owner agreed in the criteria below.

Servers: the Builder never starts Storybook or any other server. The owner starts Storybook from the command the Builder gives him.

## User and core tension

A visitor sizing up Bernardo's work, usually a hiring lead or a peer, skimming first and reading second. The tension: the direction is loud at poster scale (Anton slabs, Ink fills, seams top to bottom), and a case study is long-form reading with other people's screenshots in it. The blocks have to keep the board-formed structure visible while the reading text and the images stay the thing you look at.

Screenshots keep their own full color; only the frame around them is Poured grey and Ink.

Reading wins over structure: the seams and slabs frame the content and never cross the text or an image.

Promises:

- Screenshots keep their own full color; only the frame around them is Poured grey and Ink.
- The seams and slabs frame the content and never cross the text or an image.
- Reading text never drops below 16px and never runs wider than a comfortable line, at any width, in either theme.

## Acceptance criteria

Page frame

- [ ] 1. `/work/[slug]` renders inside one `<main>`, from `app/(site)/work/[slug]/layout.tsx`, and `/work` still has exactly one `<main>`.
- [ ] 2. That `<main>` draws the 13 seams top to bottom behind the header and every block. Seams sit behind type and images at their normal strength and are never drawn over them. They do not break where text sits.
- [ ] 3. The `<main>` has side padding of `clamp(16px, 4vw, 48px)`, is at most 1440px wide, side padding included, and is centered.
- [ ] 4. Blocks stack with one gap between them, `clamp(40px, 5vw, 72px)`, and no block sets its own outer side margin.

Reading text

- [ ] 5. RichText paragraphs and list items are Archivo, weight 400, `clamp(16px, 0.5vw + 14px, 22px)`, sentence case, flush left on the first seam.
- [ ] 6. The reading column spans all 12 columns below 600px, 8 from 600px and 7 from 1024px, and at 375, 768, 1280 and 1920 no line of a paragraph holds more than 80 characters. If the two disagree, the 80 wins and the Builder says so. Reading text means RichText paragraphs, list items and blockquotes, Quote text and the header summary. The 16px floor and the 80-character line apply to all of them. Mono labels and captions are not reading text.
- [ ] 7. `strong` is weight 600, upright. `em` is italic, a real Archivo Italic file and never a slanted upright, at the weight of the text around it: 400 in body copy, 600 inside a blockquote, 600 inside `strong`, and `strong` inside `em` is 600 italic. (Amended 2026-12-11 by `docs/specs/real-italics.md`; it read "`em` is also weight 600 and not italic".)
- [ ] 8. Links are the foreground color with a 1px underline. Under the pointer the underline is 2px, with no transition. On keyboard focus they show the global 2px outline.
- [ ] 9. `ul` items carry a square marker and `ol` items a number in JetBrains Mono, both in the foreground color. The marker starts on the seam and the item text is indented 1.5em.
- [ ] 10. A RichText `h2` looks exactly like a SectionHeading title: slab above, Anton capitals. `h3` is Anton capitals at 36px with a slab. `h4` is JetBrains Mono 700 at 16px, capitals, no slab.
- [ ] 11. `code` is JetBrains Mono at 0.9em, never under 16px.
- [ ] 12. A RichText `blockquote` is set like the Quote block's text, without an attribution.

SectionHeading

- [ ] 13. The title renders through `SlabHeading` as an `h2`. Its size is `clamp(36px, 5vw, 64px)`, set by a class.
- [ ] 14. `SlabHeading` gains an opt-in size variant that picks a class. Its default render is unchanged and a test proves it, and the variant has its own story.
- [ ] 15. The eyebrow is JetBrains Mono, 12 to 16px, and sits above the slab rule, since it comes before the `h2` in the cms markup.
- [ ] 16. With no eyebrow, nothing is rendered in its place and the slab is the block's top edge. The anchor `id` still lands on the wrapper.

Image and Gallery

- [ ] 17. An image's left and right edges both sit on a seam, at every size and width. Inside a gallery, an image's inner edges sit half a gap off the seam; every other image keeps both edges on seams.
- [ ] 18. `inline` spans the reading column, `wide` spans 10 columns from 600px, `full` spans all 12. Below 600px all three span 12. All start on the first seam. The size picks a class.
- [ ] 19. Images are plain `img` elements with their content `width`, `height`, `alt`, `loading` and `decoding` unchanged. They scale to their column and keep their aspect ratio, with no crop.
- [ ] 20. No filter, blend, tint or opacity is applied to an image in either theme.
- [ ] 21. A caption is JetBrains Mono, 12 to 16px, under the image, flush left on the image's left seam.
- [ ] 22. A Gallery lays its images out in 2, 3 or 4 columns from the content's `columns`. Gallery images have space between them: the gap is `clamp(12px, 1.5vw, 24px)`, the same across and down, and each gap between two cells is centered on a seam, so the seam shows through it like a panel joint. The gallery's outer left and right edges stay on seams. Cells keep their own aspect ratio and align to the top.
- [ ] 23. Below 600px a Gallery is 2 columns whatever `columns` says.

Quote, Metrics, Divider, Spacer

- [ ] 24. Line breaks typed into a Quote's text show as line breaks.
- [ ] 25. Quote text is Archivo, weight 600, `clamp(18px, 0.5vw + 16px, 22px)`, starting on the second seam from 600px and on the first seam below.
- [ ] 26. The attribution line is JetBrains Mono, 12 to 16px, under the quote on the same seam. With no attribution and no role there is no caption and no empty gap.
- [ ] 27. No quotation marks or other glyphs are added by CSS.
- [ ] 28. Metrics lay out up to 4 per row from 600px, each spanning 3 seam columns, and 2 per row below. Each value is Anton capitals at `clamp(36px, 6vw, 96px)`, line height 1. Each label is JetBrains Mono, 12 to 16px, under its value. Long labels wrap inside their columns.
- [ ] 29. A Divider is a 6px foreground-color rule the full content width. `sm`, `md` and `lg` set the room above and below it at 24, 48 and 96px, in place of the block gap, not added to it.
- [ ] 30. A Spacer is a box 24, 48 or 96px tall for `sm`, `md` and `lg` that takes the block gap above and below like any block, and stays hidden from screen readers.

Case study header

- [ ] 31. The header wall is a foreground-color fill the full content width, holding the title in the ground color, Anton capitals. The title is `clamp(36px, 6vw, 96px)` at line height 1, the index row's size, so the later lift has nothing to resize.
- [ ] 32. Client, role and year are JetBrains Mono, 12 to 16px, under the wall. From 600px the three sit in one row, each spanning 4 columns, starting on the first, fifth and ninth seams. Below, they stack. Terms are weight 400, values weight 700.
- [ ] 33. The summary is set as reading text in the reading column.
- [ ] 34. The cover spans all 12 columns with both edges on seams, in its own colors.

Both themes, markup, direction

- [ ] 35. Every color in the block styles comes from `--fg`, `--ground` or the seam token, and the literal-color test still passes.
- [ ] 36. No block, the header or the layout renders a `style` attribute, and every cms test passes unchanged.
- [ ] 37. Each block keeps the cms elements, order and attributes. Only `class` attributes are added, plus the `SlabHeading` swap for the `h2`.
- [ ] 38. Video and BeforeAfter render exactly as on main.
- [ ] 39. `docs/direction.md` gains two jobs: Anton for metric values, JetBrains Mono for a fourth-level heading. Its fifth Never gains the gallery clause: "...except the inner edges of gallery images, which sit half a gap off the seam that runs through the gap".

Stories and checks

- [ ] 40. SectionHeading, RichText, Image, Gallery, Quote, Metrics, Divider, Spacer and the header each have a story that renders in both themes from the Theme global, on fixture data.
- [ ] 41. One case-study story stacks the header and every block inside the same `<main>` frame the layout uses.
- [ ] 42. `tests/site/blocks.test.ts` checks criteria 17, 18, 22, 24, 35 and 36 at file level, and a story play function measures 6 and 17 in the browser.
- [ ] 43. `typecheck`, `lint`, `test`, `build` and `build-storybook` pass.
- [ ] 44. A test fails if a style rule for SectionHeading, RichText, Image, Gallery, Quote, Metrics, Divider, Spacer or the case study header declares a transition or an animation. Video and BeforeAfter are not checked.

Added after the pass 2 critique, on the owner's yes

- [ ] 45. The mono limits in `docs/direction.md` gain the clause "inline code inside reading text follows its paragraph at 0.9em and may pass 16px".
- [ ] 46. Every slab heading has line height 0.9, on every page and in every story, so the lines of a wrapped heading do not touch. The Anton limits in `docs/direction.md` say so, and the S4 test in `tests/site/` that checks the slab heading's line height is updated to match.
- [ ] 47. Text selected on the header wall shows on a ground-color fill with foreground-color type, the reverse of selection elsewhere, in both themes.
- [ ] 48. `docs/atelier-status.md` moves its Next line on to part 2 and records this session's decisions.
- [ ] 49. An ordered-list number sits on the baseline of its item's first line at 375, 768 and 1280.

## States to cover

- default
- hover
- focus
- image inline
- image wide
- image full
- gallery 2 columns
- gallery 3 columns
- gallery 4 columns
- full case study
- longest string
- missing optional fields
- one item
- many items
- empty

## Data to cover

- Longest realistic string: stand-in stress fixtures on the owner's say-so, checked against real values when the C10 import lands. Section title, 71 characters, reused from S4 ("Redesigning the end-to-end onboarding experience for enterprise clinics"). Image caption, 140 characters, one sentence. Quote, about 280 characters with 3 typed line breaks. Attribution, 29 characters ("Firstname Lastname-Hyphenated"), plus role, 43 characters ("Director of Product Design, Regional Health"). Metric value, 7 characters ("12,400+"), with a short one ("3x") in the same block so mixed widths get checked. Metric label, 60 characters
- Missing optional fields: eyebrow, anchor, caption, attribution and role can each be absent. Nothing shows in their place and no gap is left
- Counts: 0, 1 and many. 0 means a RichText with an empty doc and a header with an empty summary, both rendering no gap; a gallery or a metrics block with 0 items cannot publish, so it is not covered. 1 means a gallery of one image and a single metric. Many means 12 gallery images and 8 metrics
- Fixture source: `lib/content/schema.ts` for the shape and `content/case-studies/sample-clinic-scheduling.json` for the base values, which match production in shape and not in values, with the stress values in `stories/fixtures.ts`

## Motion to cover

none, no motion

## Visual baseline

none, first build

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Styling or changing Video and BeforeAfter, and `loop-playback.ts` (part 2)
- The lift into the header wall and any View Transition
- The top row, navigation, footer and mounting the theme switch or social row
- Home, `/work` and `/contact`
- `next/image`, cropping, and anything that reads `focalPoint`
- Rendering tags, or any element the cms markup does not already have
- The editor chrome and how blocks look inside the Puck editor
- The sample images in `public/samples/` and the case study JSON in `content/`
- The cms lane: `lib/`, `app/api/`, `proxy.ts`, `e2e/`, everything under `tests/` except `tests/site/`, `app/(site)/work/page.tsx`, `app/(site)/work/[slug]/page.tsx` and the root `SPEC.md`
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

- `docs/direction.md`, for the two type jobs and the gallery clause (criterion 39)
- `docs/atelier-status.md`, to move the Next line on and record this session's decisions
- `components/SlabHeading.tsx`, for the opt-in size variant (criterion 14)

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class and the SlabHeading variant is listed in the assumptions log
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

G9: about 88 source lines (88 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3, on the owner's say-so. The cap is 400.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (the existing script, port 6006), opens the full case-study story, flips the Theme global, and resizes through 375, 768 and 1280. It needs nothing new.
- The Vercel preview of `/work/sample-clinic-scheduling` from the PR. It needs the GitHub to Vercel hookup the repo already has, and no env key.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- Real longest values against the stand-in stress strings (caption, quote, attribution, role, metric value and label): checked in C10 when the Squarespace import lands. Owner: Bernardo.
- Convention C66 (first metric left, middle centered, last right) is not followed, because the direction puts every line of type flush left on a seam. Confirm at wrap. Owner: Bernardo.
- Video and BeforeAfter stay bare until part 2. Owner: Bernardo.
- Whether the Vercel preview link opens without a Vercel login for whoever it is sent to. Owner: Bernardo.
- Gallery rows come out ragged, because the outer cells are half a gap wider than the inner ones. Left as built and judged on real screenshots in C10. Owner: Bernardo.
