Lane: sketch first
Finding: edit mode drew its own stripped copy of each page, so the site bar, the footer and the page frame vanished the moment editing began. Instead: the editor and the public page render the same shell components (SiteFrame, CaseShell), so a part added to one shows in both.
Finding: a second open PR owned the public case study layout, so the shared shell could not be put under it in this build. Instead: run the open PR check on the file list before the SPEC names a shared component, and plan which PR adopts it.

SPEC: docs/specs/edit-frame.md. Sketch: docs/sketches/edit-frame/ (opt-1 kept, opt-2 killed by Bernardo).

## Done when, proven

Site half (site lane), on claude/project-thread-8p3ypd:

- SiteNav has an edit-mode form, CaseShell and SiteFrame exist, PhotographyPage passes `editing` to its bar: `npx vitest run` printed `Tests  1166 passed (1166)`
- Types: `npx tsc --noEmit` printed nothing
- Production build: `npm run build` (see Floor)
- Every state under States to cover that applies is rendered from the real components: stories "Editor/Edit mode keeps the frame" (Default, Hover, Focus, LeastRoom, Error, LeavingWhileSaving)

Editor half (cms lane): to be filled by the cms build that carries this PR (e2e/gate/edit-frame.e2e.ts, the two promise checks).

## Owed

- "the UI shouldnt change": only checked against a fake, so open a case study and home in edit mode on the preview and compare each with its public page. Owner: Bernardo, this lane.
- "the edit dot pointer gets flipped to a normal link pointer when hovering over any navigation pathway": only checked against a fake, so hover the bar, the footer and an index row in edit mode on the preview. Owner: Bernardo, this lane.
- Touch on a real phone: tap Work in a case study's bar in edit mode on the preview and land on the index, still editing. against: preview. Owner: Bernardo, this lane.
- The public case study layout (`app/(site)/work/[slug]/layout.tsx`) adopts CaseShell, and `tests/site/work-link.test.ts` asserts it there. PR 205 owns that file until it merges. Owner: the site build that follows PR 205, this lane.
- The allowance for `app/edit/page.tsx` and `app/edit/photography/page.tsx` in the seam test of `tests/site/tokens.test.ts` goes once both use SiteFrame. Owner: the site build that follows PR 205, this lane.
- Dark theme renders of the six states: the shots labelled dark came out light, so dark was not looked at. Owner: the site build that follows PR 205, this lane.
- Criterion 7 does not say what a screen reader hears or where focus lands. Owner: Bernardo, this lane.

## Floor

- Gate e2e: to be recorded by the cms build that carries this PR; not run on the Mac, where the gate would start a server
- Production build: `npm run build` passed
- Throwaway content: none, only stories and fixtures were rendered
- Sketch: matches docs/sketches/edit-frame
- Carry: cms lane, `npm run e2e:gate` to be recorded by the cms build that carries this PR
- Could not test: the real editor canvas with the bar in it (no server on the Mac), dark theme, a real phone, a trackpad iPad

## Merge danger

Merge danger: two-way door. Only components, one layout wrapper, stories and tests change, and no content or data.
How to undo: revert the merge commit.
