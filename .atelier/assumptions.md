# Assumptions

## A1
- Choice: Updated the IndexEditList hidden-row story play to assert opacity "0.5" in place of "0.62". The SPEC names tests/site only, but the play would fail against the new rule and the Proof line needs every play to pass.
- Why: the play asserted the old value; leaving it would break criterion 5's intent and the Proof.
- Kind: unspecified
- Where: stories/IndexEditList.stories.tsx
- Verdict:

## A2
- Choice: The test asserts `opacity: 0.5;` with the semicolon, so it cannot match a longer value such as 0.5x.
- Why: `toContain("opacity: 0.5")` would also pass on 0.55.
- Kind: unspecified
- Where: tests/site/index-edit-rows.test.ts
- Verdict:

## A3
- Choice: Wording of the exception in docs/direction.md (Ink line and Editor chrome line) and of the stylesheet comment: "Bernardo's accepted exception to the 4.5:1 floor for the year, ruled Dec 13, 2026". Kept the test phrase "index row's type at 50 percent opacity" intact inside the Ink line.
- Why: the SPEC asks for the exception to be named; exact words were not given.
- Kind: unspecified
- Where: docs/direction.md, app/globals.css
- Verdict:

## A4
- Choice: Rendered against a Storybook dev server on localhost:6007 that Bernardo started from this worktree (`npm run storybook -- -p 6007`), not the static build the SPEC's Proof line names. The first run hit his 6006 Storybook, which serves his own checkout at 62 percent, and was replaced.
- Why: the Builder never starts servers; the plays ran through the render harness.
- Kind: unspecified
- Where: .atelier/plays.txt
- Verdict:

## A5
- Choice: Noticed and not done: the other 62 percent values (the pointer menu's resting controls, app/globals.css ~1421 and docs/direction.md lines 9 and 57, tests/site/editor-kit.test.ts) are a different rule and are untouched, as instructed.
- Why: out of scope.
- Kind: unspecified
- Where: app/globals.css
- Verdict:
