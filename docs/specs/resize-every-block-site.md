# SPEC: Every content block takes a placement, the site half

## Goal

On /edit only Text, Image and Video can be resized by their corner points. Bernardo found that confusing on Dec 13: "I should be allowed to resize the contents of a block, I think we were too strict with the initial spec, but I expect when the inner element is selected that the corner end points appear and let me drag it". He then ruled that the Inline, Wide and Full selectors go, since every block can be sized on the grid, and that "everything stacks on mobile". On the card he picked "Yes: reflow, width only": a narrower block wraps its words, type stays on the scale, and height follows content.

This is the site half. The five other content blocks (Section heading, Quote, Metrics, Gallery, Before/After) accept a placement and sit on the 12 columns by the rules Text, Image and Video already follow. The image tools lose Inline, Wide and Full. The dashed hover outline matches the box the frame draws. The cms half adds placement to the schema, passes it from `lib/puck/config.tsx` and extends which blocks are resizable, on top of this branch.

Core task: none, visual-only

Proof: `npm test` passes, including `tests/site/` checks that each of the five blocks writes `data-start` and `data-span` from a placement and none without one, that the image tools hold no size control, and that the stylesheet places the five by the shared placement rules. Every story play passes on this worktree's Storybook, recorded in `.atelier/plays.txt`, and the render shots under `.atelier/renders/resize-every-block-site/` show every state below.

Source of truth: `docs/direction.md` for every value.

Servers: the Builder never starts Storybook or any other server. A Storybook from this worktree may be answering on localhost:6007; check its process's working directory is this worktree before rendering. If nothing answers, hand the owner the command.

## User and core tension

Bernardo, laying out a case study on /edit. The tension: every block should size the same way, by its corner points on the grid, while nothing already on the live site moves on its own and nothing gets unreadable when it is narrowed.

Promises:

- Every content block sizes the same way.
- Nothing on the live site moves by itself.
- Narrower means wrapped, never smaller.

## Acceptance criteria

- [ ] 1. `SectionHeading`, `Quote`, `Metrics`, `Gallery` and `BeforeAfter` in `components/blocks/` each accept an optional `placement?: Placement` prop (`{ start: number; span: number }` from `lib/content/layout`), and write `data-start` and `data-span` on their outer element from it, exactly as `RichText`, `Image` and `Video` do. With no placement they write neither attribute.
- [ ] 2. A placed block of the five sits on its own columns by the stylesheet's placement rules that Text, Image and Video use: from 768px on its start and span, beside the block before it when it starts to the right of it and nothing in that row is in its way; under 768px it stacks at the full width, as every block does today. Its own side margins (the 2 to 9, 3 to 9 or 1 to 12 it keeps today) give way to the placement, as they do for a placed Text block.
- [ ] 3. A block of the five with no placement looks exactly as it does today, in every theme and at every width. The live site's existing case studies do not move.
- [ ] 4. Reflow, not scale: a narrowed block of the five wraps its words and keeps its type on the scale. A Metrics block narrowed below its row of figures wraps its figures onto more rows; a Before/After narrowed keeps its labels whole. Height follows content. No block scrolls sideways at any placement.
- [ ] 4a. From 768px a placed Gallery divides its span evenly into images at least 2 columns wide, up to its own count per row, and wraps the rest onto more rows: a span of 12 or 8 gives 4, 6 gives 3, 4 gives 2, 3 or less gives 1 (each capped at the gallery's own count). Every image's outer edges sit on a seam, and its inner edges sit half a gap off the seam that runs through the gap. A Gallery with no placement keeps its rules as they are today. Bernardo's ruling, Dec 13.
- [ ] 4b. From 768px, when two placed blocks touch in a row (the second starts in the column right after the first ends), and the first one holds text (Text, Section heading, Quote, Metrics), the first one keeps a full row gap of inner padding on its right side, so its words never run into its neighbour's. The second block gets no padding: its type stays flush left on its seam. Image, Video, Gallery and Before/After are never padded. Under 768px, where every block stacks, nothing changes. Bernardo's ruling, Dec 13, 12:10 PM ET ("gap on the left block only"), replacing his 11:41 ruling of half a gap on each touching side.
- [ ] 5. Divider and Spacer take no placement and are not edited.
- [ ] 6. One box per block: on the editor canvas the dashed hover outline is drawn on the same box the selected frame's solid outline draws, for every block. A Section heading's hover outline hugs its columns (2 to 9 unplaced) as its frame does, not the full grid.
- [ ] 7. The image tools in the pointer menu (image mode) hold no Inline, Wide or Full control. Replace image, Alt text, Caption, move, Duplicate and Delete stay, in the order they have now. The corner points are the one way to size an image.
- [ ] 8. An image with no placement still renders by its stored size class (inline 2 to 9, wide 1 to 10, full 1 to 12), so existing images do not move.
- [ ] 9. The old FloatingBar stays as it is, with its Done control, because `lib/puck` and `lib/edit` still import its types. The PR says so under "For the cms window".
- [ ] 10. `BlockFrame` is not changed unless a block of the five draws its frame on the wrong box; if so, the PR says which and why.
- [ ] 11. The PR body lists, under "For the cms window", the exact prop each of the five now takes, and whether the `size` prop on the pointer menu's image tools is still accepted (and ignored) or gone.
- [ ] 12. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- placed beside
- narrowed
- phone width
- hover outline
- image tools
- dark
- longest string

## Data to cover

- Longest realistic string: the Section heading title and the Quote text from `stories/fixtures.ts`, at a span of 4, wrapped and whole.
- Metrics with four figures, the most a study has, at a span of 4.
- Fixture source: `stories/fixtures.ts`.

## Motion to cover

none, no motion

## Visual baseline

The case study stories as they render today on this branch's parent (`stories/CaseStudy.stories.tsx`, `stories/EditPage.stories.tsx`), for criterion 3, and the pointer menu's image mode in `stories/PointerMenu.stories.tsx`.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Capping body images below 12 columns: parked for the polish round
- The case study hero image, which keeps the full width and takes no resizing
- Divider and Spacer
- Removing FloatingBar or its Done control
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`. The schema, `lib/puck/config.tsx`, `RESIZABLE` and the gate test are the cms half.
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

- `docs/direction.md`, if a line names the image sizes or the hover outline's box, and to name the five blocks in the placed-block motif, the placed gallery's images per row (4a) and the padding between touching text blocks (4b)
- `docs/atelier-status.md`, updated at wrap

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class, prop and export is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G10 Taste

G9: about 60 source lines (60 x 1.0). Stop and ask past 350.

Riskiest slice: criterion 3. Why riskiest: the five blocks' own side margins and the placement rules meet in the same selectors, and a rule that keys on the wrong attribute moves every unplaced heading and quote on the live site.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo opens the case study story and the placed stories, light and dark, at 375 and 1280: nothing unplaced has moved, a placed heading, quote and metrics sit beside their neighbour and wrap, and the image tools show no size control.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- The story play run, recorded in `.atelier/plays.txt`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
