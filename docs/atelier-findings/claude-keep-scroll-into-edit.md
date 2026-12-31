# Atelier findings: claude/keep-scroll-into-edit

## Findings

- **A page load between two views of one page loses the reader's place, and the build that adds the load owns that.** The draft sheet (Dec 26, 2026) covered the load into edit mode so well that nobody checked where the page was when the sheet cleared: always the top. Bernardo, Dec 30, 2026: "when I am in scroll down a page and enter edit mode I want my scroll position to be tracked so it doesnt send me back up to the page". What Atelier should do when a mode opens by a page load over the same content: carry the scroll across it, try the way in from the middle of a page (not only from the top, where every test starts), and say which pages can't match by distance. Here home could not (its public page scrolls through a story its editor holds still) and the photography page could not (its editor has a strip over the roll and a field under every photograph). Each was found by a Critic, one read apart, not by the build: the build assumed "the page is the editor" for every page because it is true of a case study.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
