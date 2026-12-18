Lane: sketch first
Finding: edit mode drew its own stripped copy of each page, so the site bar, the footer and the page frame vanished the moment editing began. Instead: the editor and the public page render the same shell components (SiteFrame, CaseShell), so a part added to one shows in both.
Finding: a second open PR owned the public case study layout, so the shared shell could not be put under it in this build. Instead: run the open PR check on the file list before the SPEC names a shared component, and plan which PR adopts it.

SPEC: docs/specs/edit-frame.md. Sketch: docs/sketches/edit-frame/ (opt-1 kept, opt-2 killed by Bernardo).

## Done when, proven

Site half (site lane), on claude/project-thread-8p3ypd:

- SiteNav has an edit-mode form, SiteFrame frames the public pages, CaseShell stands around the public case study (PR 205's back-to-top band inside it), PhotographyPage passes `editing` to its bar: `npx vitest run` printed `Tests  1172 passed (1172)`
- Types: `npx tsc --noEmit` printed nothing
- Production build: `npm run build` (see Floor)
- Atelier's render harness: `node ~/.claude/atelier/render/cli.mjs --plan .atelier/render-plan.json --fixtures-dir .atelier/sb` printed `Rendered 36 shots for edit-frame ... ok:36`, six states in light and dark at 375, 768 and 1280, overflow 0. Axe: 0 serious, 0 critical, 6 moderate (`region`, the error story only, where the story sets the publish bar outside a landmark). Five shots are in docs/sketches/edit-frame/renders/
- Every state under States to cover that applies is rendered from the real components: stories "Editor/Edit mode keeps the frame" (Default, Hover, Focus, LeastRoom, Error, LeavingWhileSaving)

Editor half (cms lane): to be filled by the cms build that carries this PR (e2e/gate/edit-frame.e2e.ts, the two promise checks).

## Owed

- "the UI shouldnt change": only checked against a fake, so open a case study and home in edit mode on the preview and compare each with its public page. Owner: Bernardo, this lane.
- "the edit dot pointer gets flipped to a normal link pointer when hovering over any navigation pathway": only checked against a fake, so hover the bar, the footer and an index row in edit mode on the preview. Owner: Bernardo, this lane.
- Touch on a real phone: tap Work in a case study's bar in edit mode on the preview and land on the index, still editing. against: preview. Owner: Bernardo, this lane.
- In the 1280 renders the video and before/after fixtures paint blank, and in dark the three figures too; at 375 they paint. Not looked into, and not the frame this build adds: look at one case study with media on the preview in dark. Owner: Bernardo, this lane.
- Criterion 7 does not say what a screen reader hears or where focus lands. Owner: Bernardo, this lane.

## Floor

- Gate e2e: to be recorded by the cms build that carries this PR; not run on the Mac, where the gate would start a server
- Production build: `npm run build` passed
- Throwaway content: none, only stories and fixtures were rendered
- Sketch: matches docs/sketches/edit-frame
- Carry: cms lane, `npm run e2e:gate` to be recorded by the cms build that carries this PR
- Could not test: the real editor canvas with the bar in it (no server on the Mac), 320 in the harness (it has no such width), a real phone, a trackpad iPad

## Merge danger

Merge danger: two-way door. Only components, one layout wrapper, stories and tests change, and no content or data.
How to undo: revert the merge commit.
