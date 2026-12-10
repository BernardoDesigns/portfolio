# Atelier status

## Next

Site, parked 2026-12-10: S6 (blocks part 2) is built and sits in draft PR #32 on `build/blocks-2`. Pass 3 is done, the Critic's verdict is pass and CI is green. What is left is Bernardo's hand check, then `/wrap`, then the merge. The build session is still open.

Hand checks for S6, before the merge:

- Storybook (`npm run storybook`): Video, BeforeAfter, Quote and WorkList stories in both themes.
- The slider drag with a real pointer, including the grabbing cursor when the pointer leaves the box. The harness cannot film Storybook, so the drag was never filmed.
- The loop story in a real browser: plays on scroll-in, pauses out of view, the pause sticks, poster only under reduced motion. The harness never saw the loop play.
- The Vercel preview: `/work/sample-field-notes` for the player video and the slider, `/work` for the title and year separator.
- At 1280x800 the Before and After labels sit below the fold. Decide whether the 12-column box is too tall on a laptop.

Notes for `/wrap`: assumption A16 in `.atelier/assumptions.md` is stale, because PR #31 loosened the cms test. The stash "blocks-1 leftovers" holds the blocks-1 `.atelier/` files and is kept, not dropped.

After S6 the next site ticket is Bernardo's to name, and he starts it in the site window. The cms window can now make Quote's attribution and role inline fields in `lib/puck/config.tsx`.

## Owed

- Loop video hand check on the Vercel preview once a published case study has a loop.
- Film slab-fill and moon-slide on their first real page (home or /work).
- The page that first mounts the theme switch owes pulling its pill flush with the right edge of the content width: the pill sits 5px inside its 44px hit area.
- The C10 import owes a look at ragged gallery rows and unequal cell widths with real screenshots, which the gap-on-seam geometry forces.
- The grain ticket owes the real tile: the stand-in noise stays until Bernardo sends the sketchbook scan.

## Decisions

- 2026-12-10: Grain strength holds at 14% multiply in light and 10% screen in dark. Bernardo checked both on the first render.
- 2026-12-10: The seam grid is 13 lines on 12 columns, both outer edges closed, so a full-width image has a seam under each edge.
- 2026-12-10: Archivo and JetBrains Mono ship as variable Latin woff2 files, limited by font-weight ranges 400-600 and 400-700.
- 2026-12-10: New specs go in `docs/specs/`, one file per slug. The root `SPEC.md` is the cms lane's.
- 2026-12-10: Site owns `tests/site/`, which checks only site-lane files. Everything else under `tests/` and `e2e/` stays cms.
- 2026-12-10: The size factor for estimates is 1.0, from S3 (190 estimated, 183 actual), in place of the motion-lab 1.88. Later sessions use 1.0 until five PRs give a median.
- 2026-12-10: Storybook stories may use fixture data. The "no sample data" Never applies to the public site only.
- 2026-12-10: The `dark` class in the Storybook preview stays as a documented harness shim. The render harness cannot check `data-theme`, and nothing in `app/`, `components/` or `stories/` may read the class.
- 2026-12-10: The social row ships three links (GitHub, LinkedIn, email) from `app/(site)/site-config.ts` and renders any number. The X glyph is drawn and stays out of the config until Bernardo says it comes back.
- 2026-12-10: The direction's Ink line gained the button's 1px outline and the button's and icon link's fill under pointer.
- 2026-12-10: Index row numbers and titles are `clamp(36px, 6vw, 96px)`, from round 1.
- 2026-12-10: A transition the harness cannot film on Storybook is marked not filmable in its SPEC and gets an Owed line here naming where it will be filmed.
- 2026-12-10: Case study text never runs wider than 30 type sizes (about 75 characters), because the 7-column reading column held 85 at 1280. Images keep the seams.
- 2026-12-10: Gallery gaps are centered on seams, so cells in a row are unequal by half a gap. Ragged rows are left for the C10 screenshot check.
- 2026-12-10: Inline code inside reading text follows its paragraph at 0.9em and may pass 16px; the direction's mono limits say so.
- 2026-12-10: Every slab heading has line height 0.9, so wrapped lines do not touch. The mast stays at 0.82.
- 2026-12-10: Text selected on the case study header wall shows on a ground fill with foreground type.
- 2026-12-10: An ordered-list number shares its item's first baseline through a grid with baseline alignment, not a tuned offset.

## Splits

- S3 was not split: one PR at about 183 counted lines against an estimate of 357, with a hard stop at 400.
- S4 was not split: one PR at about 257 counted lines against an estimate of 261, with a hard stop at 400.
- S5 part 1 was not split: one PR at about 57 counted lines against an estimate of 88, with a stop line at 350.
