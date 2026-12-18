# Assumptions

## A1
- Choice: The public case study layout does not adopt CaseShell in this build. It keeps drawing SiteNav and SiteFooter itself. OWED: once PR 205 merges, app/(site)/work/[slug]/layout.tsx wraps its ViewTransition main in CaseShell, and tests/site/work-link.test.ts then asserts CaseShell there instead of `<SiteNav />`.
- Why: PR 205 owns that layout and tests/site/foundations.test.ts; the owner said not to touch them.
- Kind: unspecified
- Where: app/(site)/work/[slug]/layout.tsx
- Verdict:

## A2
- Choice: The seam-mount test allows app/edit/page.tsx and app/edit/photography/page.tsx to mount Seams directly. Remove the `allowed` list in tests/site/tokens.test.ts once the cms lane swaps both to SiteFrame.
- Why: cms built those two pages with their own Grain + Seams + div.site before SiteFrame existed.
- Kind: unspecified
- Where: tests/site/tokens.test.ts
- Verdict:

## A3
- Choice: SiteFrame lives in components/SiteFrame.tsx and CaseShell in components/case/CaseShell.tsx, as the brief named them. New components, none in the manifest to take.
- Why: the SPEC names both.
- Kind: invented-component
- Where: components/SiteFrame.tsx, components/case/CaseShell.tsx
- Verdict:

## A4
- Choice: The state stories sit in stories/EditFrameStates.stories.tsx under "Editor/Edit mode keeps the frame", beside the sketch sheet. The article is the EditPage story's component with kit={false}; the publish bar is the real StatusChip with status "error" or "saving". Hover and focus act on the Work link; least room is a 320 wide viewport.
- Why: the sketch file holds the killed option too; the editor's own StatusChip is never redrawn.
- Kind: unspecified
- Where: stories/EditFrameStates.stories.tsx
- Verdict:

## A5
- Choice: Renders came from a static Storybook build shot with Playwright (no base URL was running, and the brief said not to start one), so there is no .atelier/render-plan.json manifest. Shots and manifest.json are in the scratchpad, frame/states.
- Why: the render harness needs a running base URL.
- Kind: unspecified
- Where: /private/tmp/claude-501/s/668150188968/scratchpad/frame/states/manifest.json
- Verdict:

## A6
- Choice: Noticed, not done: docs/atelier-findings.md does not exist, and docs/atelier-status.md has Owed lines with no owners.
- Why: outside this SPEC.
- Kind: unspecified
- Where: docs/
- Verdict:
