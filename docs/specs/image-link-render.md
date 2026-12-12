# SPEC: Image link render: a linked image is clickable on the public page

## Goal

An Image block can already store a link (the cms lane, `docs/specs/image-link.md`). This ticket draws it: on the public page a linked image is one plain link around the picture, so a visitor can click or Tab to it and go where Bernardo pointed it.

Core task: none, visual-only
Proof: `npx vitest run tests/site/blocks.test.ts` passes and `.atelier/plays.txt` records a run of the Image story checks at 375, 768 and 1280

The contract is "For the site window" in `docs/specs/image-link.md`. Source of truth for every value: `docs/direction.md`.

Servers: the Builder never starts Storybook or any other server. The owner starts them from the commands the Builder gives him.

## User and core tension

A visitor reading a case study, and Bernardo editing it. The tension: the same block is a link on the public page and a thing to select on the editor canvas. A visitor's click has to go somewhere, and Bernardo's click has to select the block and go nowhere.

Promises:

- No link or an empty one renders exactly as today.
- On the editor canvas a click selects the block.
- No new colors.

## Acceptance criteria

- [ ] 1. With a non-empty `link`, the image is wrapped in one `<a href={link}>` and the caption stays outside it. The link's name is the alt text. With an empty alt (drafts only) the link takes its name from the caption, or failing that "Open" and the link's host or path (for a `mailto:`, the address), and the image keeps `alt=""`. announced: the alt text, as a link. focus: Tab lands on the link, once.
- [ ] 2. A site path (starts with `/`) and a `mailto:` open in the same tab, with no `target` and no `rel`. An http or https address opens in a new tab with `target="_blank" rel="noreferrer"`.
- [ ] 3. On the editor canvas (`puck.isEditing` true) there is no anchor: the markup is today's figure, so a click selects the block.
- [ ] 4. No link, or `""`, renders today's markup exactly.
- [ ] 5. Focus: the site's normal ring sits around the image, not the caption. The anchor is `display: block` and sized to the image, so the focus ring and the hover outline wrap the picture and not one text line.
- [ ] 6. Hover: a 2px Ink outline flush on the image's outer edge, instant, with no transition. It is drawn with `outline` and a zero or negative offset, never a border, so the image's box and its seams cannot move. It trades in dark, and it stays distinct from the focus ring, which stands 2px off. Hover while focused shows the focus ring alone.
- [ ] 7. A plain `<a>`: no click handler, no script, and Image stays a server component.
- [ ] 8. `docs/direction.md`: the Ink palette line names the hover outline, in this PR.
- [ ] 9. `typecheck`, `lint` and `test` pass.

## States to cover

- default
- linked
- hover
- focus
- hover and focus
- on the editor canvas
- longest string
- missing optional fields

## Data to cover

- Longest realistic string: the caption, `stress.caption` in `stories/fixtures.ts`, the stand-in the owner approved until the C10 import brings real ones
- Missing optional fields: link and caption can both be absent; with no link the figure is today's, with no caption it is the image alone
- The block holds one image and is not a list, so there is no zero, single or several case to cover
- Fixture source: `stories/fixtures.ts` (`sampleImage`, built from the schema's sample block)

## Motion to cover

none, no motion

## Visual baseline

The existing Image stories (Inline, Wide, Full) for the unlinked look; none, first build, for the linked one.

Direction: docs/direction.md

## Out of scope and protected paths

Out of scope:

- Links on Gallery images
- The "Link" button in the bar's image mode (the bar is being rebuilt)
- The cms lane: `lib/`, `app/api/`, `app/edit/`, `content/`, `proxy.ts`, `e2e/`, and everything under `tests/` except `tests/site/`
- `package.json` and the lockfile: no new dependency

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`
- `lib/auth/`
- `app/api/edit/`
- `app/edit/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no manifest exists yet, every new class and token is listed in the assumptions log
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest under tests/site and Storybook play functions only, e2e is the cms lane's
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene | exception: nothing is on production until launch, only previews, so no flag is needed
- G10 Taste

G9: about 25 source lines (25 x 1.0). Stop and ask past 350.

The factor 1.0 is this project's own, from S3. CSS, stories, tests and specs do not count.

Hand checks:

- Storybook: Bernardo starts it with `npm run storybook` (port 6006) and Tabs to the linked image in the Image stories, then puts the pointer on it: the two rings read as different things. It needs nothing new.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None.
