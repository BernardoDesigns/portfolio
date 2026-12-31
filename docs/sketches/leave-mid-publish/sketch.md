# Sketch: leave-mid-publish

Bernardo, Dec 31, 2026, 14:21 ET, over a screenshot of home's folded status dot: "I  just made am edit to a case study page that is mid publish, then  navigated back to the home page and it didnt alert me that a publish action was in progress. I think this is bad UX and I want eames to sketch some solutions before I make this call".

His pick, Dec 31, 2026, 14:30 ET: a tap on the decision card's option "The publish follows you", which is opt-2. The parser refused the tap's words (no option named), so there is no kill-lines.md and his pick stands here as he made it.

## Inputs

- User: Bernardo, in his own editor, who pressed Publish on a case study, typed one more fix while it built, and went back to home
- Arrives from: a case study's editor at a case study address under /edit/work, signed in, with its build still running
- Options: 3
- Finish: polished
- Surface: what the editor says about a publish that is still building once he has left the page that started it
- Real components: the status dot, the question layer, the index row's status
- Look: docs/direction.md
- Kind: flat
- Sheet: index.html

## Life

- Arrive: home's editor, mid-build: the dot wears the dashed publishing ring it wears on the study | next: keep working, on any editor page | feels: informed
- Empty | does not happen: with no publish under way the dot is as it was before this build
- First: the build ends while he is on home: a note names the study and says it is live, with Open it and Done | next: go back to the study, or close the note | feels: done
- Crowded: many = 2, a second publish made while the first still builds: the later one is the one followed | next: the same | feels: plain
- Broken: the build fails or is canceled: the same note in the alert look says the site still shows the previous version | next: Open it, and publish again there | feels: warned
- Return: he left edit mode mid-build and comes back to any editor page within the hour: the ring if it still builds, the note if it ended | next: the same | feels: nothing was lost
Hardest: First, because the note has to say the edit he made after Publish is still a draft without sounding like something went wrong

## Jobs

- Ring on the dot for a publish made elsewhere | job: say a publish is still building, on every editor page | also on: the study that published, where it already was | never: change this page's own Publish, status or bar
- The closing note | job: say how the build ended and that a later edit is still a draft | also on: a case study, home and Photography alike | never: ask a question before he may leave

## Options

- opt-1 | structure: a question as he leaves the study mid-build, Stay or Leave anyway | assumes: he wants to be stopped; one more question on every quick exit is worth it
- opt-2 | structure: nothing asks; the dot keeps the publishing ring on every editor page, then a note with Open it and Done when the build ends | assumes: he wants to keep working; a ring on a 44px dot is enough notice while it builds
- opt-3 | structure: the study's row in home's index says Publishing | assumes: he is on home and the row is on screen; Photography and other studies say nothing

## Existing UI

- the status dot | from: components/editor/PointerMenu.tsx | states: folded on home with nothing said (now-home.png), folded on the study mid-build (now-study.png), captured from the running build on Dec 31, 2026
- the question layer | from: lib/puck/layer.tsx | states: the real layer captured from the running build, each option's words put into it (opt-1.png, opt-2b.png)
- the index row's status | from: components/editor/IndexEditList.tsx | states: a row with its status (now-row.png), each option's words put into it (opt-3a.png, opt-3b.png)

## Pick

- Pick: opt-2
- Shot: opt-2a.png | stop: Arrive
- Shot: opt-2b.png | stop: First
- Faked: Crowded | words only; a second publish was not drawn
- Faked: Broken | words only on the sheet; the alert look is the layer's own
- Faked: Return | words only; the same two pictures after a load
- Source: index.html
- Settings: none
