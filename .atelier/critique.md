# Critique: feat/content-model

One Critic pass, code only (no screens: G1, G5, G6, G10 and G11 are SPEC exceptions). The Critic was read-only and reviewed the SPEC, the plan sections and every file in the PR.

Core tension: publish side holds (strict objects, URL-only media, Tiptap-only rich text). Draft side holds only for text (finding 2).

## Findings and what happened

1. major. No recorded test run (`.atelier/tests.json`) and no CI result for AC 8. Fixed: test run recorded with run-tests.sh; CI results go in the PR.
2. minor. Draft mode only relaxes text, so a just-added media block can't save as a draft. Owner decision: A5 moved to "Needs my decision".
3. minor. Optional pattern fields (`anchor`, Video `hash`) rejected an emptied `""`. Fixed, with a test.
4. minor. Errors on the block's props or the block itself were labelled `(document)`. Fixed: now `props` or `(block)`, with tests.
5. minor. The duplicate-id check was skipped when another part of the doc failed. Fixed with `when: () => true` and a defensive check, with a test.
6. minor. Rich text nodes are loose (no text check, any mark, extra keys). Owner decision: A6 moved to "Needs my decision".
7. minor. `loadCaseStudies` and `listCaseStudies` were one word apart, hidden-inclusive vs public. Fixed: `loadAllCaseStudies` and `listPublicCaseStudies`.
8. minor. The Puck-import guard missed side-effect and dynamic imports. Fixed: one pattern for every import form, with a test proving it catches them.
9. minor. A tautological test (two schema objects not identical). Removed.
10. minor. Video `videoId` and `vimeoUrl` weren't cross-checked. Fixed, with a test.
11. minor. Unused export `BlockType` (and `Block`). Removed.

Spec drift: `.github/workflows/checks.yml` was outside the SPEC's in-scope list. Fixed: the SPEC now names it, since the owner's scope asks for the regenerated workflow.

The fixes were made after the pass and were not re-reviewed, per the session's one-pass budget. Typecheck, lint, 28 tests and build pass after them.

Verdict: revise
