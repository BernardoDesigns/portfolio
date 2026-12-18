# SPEC: Edit mode keeps the site's frame

## Goal

When Bernardo edits a page, it looks like the page a visitor sees: the same site bar, header, footer, margins, column lines and grain. From the site bar he can go to home or the work list and stay in edit mode.

Core task: You are editing one case study. Get to a different case study and edit it.

## User and core tension

Bernardo, editing his own portfolio, signed in. He wants the page to stay whole while he edits it, and the site's own links to work, but the editor must never treat the site bar or footer as content, and a click on a link must never cost him what he just typed.

Promises:

- the UI shouldnt change
  Check: `npm run e2e:gate -- edit-frame -g "wears the site's bar and footer"` | against: fake
- the edit dot pointer gets flipped to a normal link pointer when hovering over any navigation pathway
  Check: `npm run e2e:gate -- edit-frame -g "gives the pointer back"` | against: fake

## Acceptance criteria

Approved by Bernardo as shown, Dec 18, 2026 (his card answer "Yes, C and D as shown", 1:28 PM ET). Lines 3, 5, 7, 8, 9 and 10 are Eames's additions, not from his messages.

- [ ] 1. A case study in edit mode shows the site bar above the article and the footer under it, same place and size as the public page, at 1440 and 390 wide.
- [ ] 2. Home in edit mode has the same margins, column lines and grain as public home, at 1440 and 390.
- [ ] 3. Photography in edit mode looks as it does today.
- [ ] 4. In edit mode, your name goes to home in edit mode. Work goes to the case study list there. You stay signed in.
- [ ] 5. The social icons and footer links go where they go on the public page.
- [ ] 6. Over every link in the bar, the footer and the index rows, the edit dot gives way to the normal link pointer. One test covers home, a case study and photography.
- [ ] 7. Clicking a bar link while an edit is still saving: the save finishes first, then the page changes. If the save fails you stay put and see "Not saved · Retry". Nothing typed is lost.
- [ ] 8. The bar and footer can't be selected, dragged or edited. Clicking them never shows block tools.
- [ ] 9. Phone and tablet previews show the bar and footer as a visitor on that device sees them.
- [ ] 10. The theme switch works in edit mode and changes the whole page.
- [ ] 11. "All case studies" stays in the Page menu.

## States to cover

- default
- hover
- focus
- least room
- error
- leaving while saving
- selected | does not apply: the bar and footer are never selectable
- empty | does not apply: the bar and footer have fixed content
- shortest content | does not apply: the labels are fixed

## Data to cover

none, not data-driven

## Motion to cover

none, no motion

## Visual baseline

docs/sketches/edit-frame/pick-case-top.png

Direction: docs/direction.md

Sketch: docs/sketches/edit-frame/

## Out of scope and protected paths

Out of scope:

- Next Project, Previous Project and Back to top on a case study: their own slice, in the front end thread.
- The block tools, the pointer menu and the publish bar's signals.
- How the public pages look.
- Sign-in.
- `docs/specs/same-edit-mode.md` stays in force. This SPEC adds to it and replaces nothing.

Lanes: site owns `components/` (SiteNav's edit form, SiteFrame, CaseShell, PhotographyPage), `app/globals.css`, stories and `tests/site/`. cms owns the canvas root in `lib/puck/`, `app/edit/`, `lib/edit/` and `e2e/`: the bar and footer in the canvas, the frame around `/edit`, leaving waits for the save, the pointer over links and both gate tests.

Protected paths:

- `auth/`
- `api/`
- `payments/`
- `lib/shared/`

## Definition of done

Quality gates, by ID and name (see `quality.md`):

- G1 System fidelity
- G2 Types
- G3 Lint/format
- G4 Tests
- G5 Accessibility
- G6 Visual
- G7 Lane
- G8 Readability
- G9 PR hygiene
- G10 Taste
- G11 Motion

G9: about 80 source lines (80 x 1.0). Stop and ask past 350.

Build-session artefacts the PR gate checks:

- Screenshots rendered for every state under States to cover
- A frame strip for every transition under Motion to cover
- The assumptions log, `.atelier/assumptions.md`, reviewed at /wrap
- A passing test run, recorded in `.atelier/tests.json`
- A reviewed critique, `.atelier/critique.md`, ending in a `Verdict:` line

Hand checks, by Bernardo on the Vercel preview, signed in with his own editor password: from a case study in edit mode click his name, then a study in the index, and confirm he is editing it; hover the bar links and confirm the normal pointer.

## Open questions

- Criterion 7 does not yet say what a screen reader hears or where focus lands when the page changes or the save fails. Eames's recommendation, not approved: announced: nothing new, the bar's own status as today; focus: stays on the clicked link. Owner: Bernardo.
- Sections A, B and E of the draft (the core task, the two promises and their checks, no model output, no outside data, no motion, the baseline, out of scope, the size, no gate exceptions) are Eames's recommendations, written on Bernardo's "your picks" and not confirmed line by line. Owner: Bernardo.
- Both promise checks run against a local build with fixture content. Each owes a hand check on the preview. Owner: Bernardo.
- Whether "All case studies" leaves the Page menu once Back to top ships. Owner: Bernardo.
