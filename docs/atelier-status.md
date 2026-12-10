# Atelier status

## Next

S4, the theme switch and the first real use of the 320ms curve: Bernardo starts it in the site window.

## Owed

- S4 owes a `::selection` rule: Ink ground with Poured grey text, swapped in dark.
- S4 owes SPEC criteria for the `.slab` class and for the Tokens page Rules section.
- S4 owes the Storybook decorator setting the theme and fonts before first paint, not after (S3 finding 2).
- S4 owes removing or justifying the harness-only `dark` class in `.storybook/preview.tsx` (S3 finding 3).
- The grain ticket owes the real tile: the stand-in noise stays until Bernardo sends the sketchbook scan.

## Decisions

- 2026-12-10: Grain strength holds at 14% multiply in light and 10% screen in dark. Bernardo checked both on the first render.
- 2026-12-10: The seam grid is 13 lines on 12 columns, both outer edges closed, so a full-width image has a seam under each edge.
- 2026-12-10: Archivo and JetBrains Mono ship as variable Latin woff2 files, limited by font-weight ranges 400-600 and 400-700.
- 2026-12-10: New specs go in `docs/specs/`, one file per slug. The root `SPEC.md` is the cms lane's.
- 2026-12-10: Site owns `tests/site/`, which checks only site-lane files. Everything else under `tests/` and `e2e/` stays cms.
- 2026-12-10: Storybook stories may use fixture data. The "no sample data" Never applies to the public site only.

## Splits

- S3 was not split: one PR at about 183 counted lines against an estimate of 357, with a hard stop at 400.
