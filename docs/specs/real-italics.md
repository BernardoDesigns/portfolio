# Real italics

Small ticket, site lane. Branch `fix/real-italics` off main. Light ceremony: no walk, no motion, one PR.

## Why

Italic text must truly slant. Today `em` renders upright at weight 600 (blocks-1 criterion 7 and the rule in `app/globals.css`), because only upright Archivo ships. Bernardo decided on 2026-12-11 that this changes.

## Acceptance criteria

- [ ] 1. `app/fonts/Archivo-Italic-Latin.woff2` is committed: Archivo Italic, variable, Latin subset, from the same source and subset as the upright file. `OFL-Archivo.txt` covers it.
- [ ] 2. It loads through `next/font/local` in `app/fonts/italic.ts`, style italic, weight range 400 to 600. Only the case study layout imports that module, so the file is preloaded on case study routes and never fetched on home or /work. Storybook's case study frame carries it too.
- [ ] 3. No italic is ever synthesized: the root sets `font-synthesis-style: none`, so text asked to be italic with no italic file stays upright.
- [ ] 4. `em` inside `.rich-text` and `.case-header` is italic at the weight of the text around it: 400 in body copy, 600 inside a blockquote, 600 inside `strong`, and `strong` inside `em` is 600 italic.
- [ ] 5. `strong` stays weight 600, upright outside an `em`.
- [ ] 6. (Folded into 4 by Bernardo's ruling on PR 63.)
- [ ] 7. `docs/direction.md`, the Archivo line: italic for titles of works and terms, 600 for emphasis.
- [ ] 8. blocks-1 criterion 7 and tokens criterion 10 say the same as 4 to 6 and 1 to 2.
- [ ] 9. The RichText story shows both marks side by side in one line, with `strong` inside `em` beside them, in both themes.
- [ ] 10. The tests in `tests/site/` check 1 to 8.
- [ ] 11. The PR says what the file adds to the font bytes, and on which routes it is fetched.

## In scope

`app/fonts/`, `app/(site)/work/[slug]/layout.tsx` (one class on its `<main>`), `stories/frame.tsx` and `stories/CaseStudy.stories.tsx` (the same class), `app/globals.css` (the emphasis rule and one root line), `docs/direction.md` (the Archivo line), `docs/specs/blocks-1.md` (criterion 7), `docs/specs/tokens.md` (criterion 10), `tests/site/blocks.test.ts`, `tests/site/tokens.test.ts`, `stories/RichText.stories.tsx`, `stories/fixtures.ts`, `docs/atelier-status.md`.

## Out of scope

Italic in Anton or JetBrains Mono. Italic outside `.rich-text` and `.case-header`. Anything in the cms lane: the editor's italic mark already writes `em`.

## Size

About 40 source lines. The font file is binary and adds none.
