# SPEC: Safe URLs only (C2 slice 2, feat/link-safety)

## Goal

Every URL in the content model passes one shared rule in `lib/content/schema.ts`: `http:`, `https:` and `mailto:` only. `javascript:`, `data:`, any other scheme and a bare string fail, in draft and publish validation alike, with the existing message format (file, block index, type, id, field). This closes the hole C1 logged as A6 (a `javascript:` link mark passed). This PR has no screen.

Core task: none, visual-only
Proof: `npm test` passes locally and as the `test` check in CI.

Note: "visual-only" is the gate's only wording for a build with nothing to walk. This PR is plumbing, as C1's was. Visual gates, walks and stills don't apply.

## User and core tension

The owner, pasting links into case studies through `/edit` later, and every visitor who clicks one. The tension: the rule has to stop a script link from ever reaching a published page, without refusing the relative site paths (`/samples/x.png`) that media already uses.

Promises:

- No `javascript:` or `data:` URL ever validates, in any URL field, in either mode.
- One rule, one place: every URL field goes through the shared check in `schema.ts`.
- Media stays referenced by URL, never embedded (C1's promise, unchanged).

## Acceptance criteria

- [ ] 1. `schema.ts` exports one URL rule that allows only `http:`, `https:` and `mailto:`, parsed the way a browser parses (so `JavaScript:` and `java\tscript:` are caught).
- [ ] 2. Rich text link marks (`marks[].attrs.href`), Video `vimeoUrl`, and image and poster `src` all use it. A `src` may still be a site path starting with `/` (but not `//` or `/\`).
- [ ] 3. For each of those fields, in draft and in publish mode: a good URL passes; `javascript:`, `data:` and a bare string fail, with a message that names the field in the existing format.
- [ ] 4. Both samples and the draft fixture still validate as before.
- [ ] 5. typecheck, lint, test and build pass locally and in CI.

## States to cover

- valid URL
- javascript: URL
- data: URL
- bare string

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

none, no screen

## Out of scope and protected paths

Out of scope:

- Rendering links (site lane, slice 1 and 3)
- `rel`/`target` on links, link attrs other than `href`
- Any other C1 assumption (A5 drafts, the rest of A6)

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity | exception: no components or screens in this PR
- G2 Types
- G3 Lint/format
- G4 Tests | exception: Vitest unit tests only, no screen to walk
- G5 Accessibility | exception: no screens to audit in this PR
- G6 Visual | exception: no screens to render in this PR
- G7 Lane
- G8 Readability
- G9 PR hygiene
- G10 Taste | exception: no screens to score, code only
- G11 Motion | exception: no motion in a validation rule

G9: about 85 source lines (45 x 1.88). Stop and ask past 350.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover: not applicable, the states are test cases
- A frame strip for every transition under Motion to cover: not applicable, no motion
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

## Open questions

- None open.
