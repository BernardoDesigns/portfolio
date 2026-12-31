# Findings: claude/publish-follows

## Findings

- A status that lives in one page's state dies with the page. The build of a publish was `useState` in the page that pressed Publish, every way out of that page is a full load, and nothing asked "who else needs to know this is still going". Worth a line on the walk: for anything that outlasts the press that started it (a build, an upload, a send), name where it is kept and what the next page says about it.
- Next runs a page's server actions one at a time. A browser test that holds one action's answer (to make a build seem to run) holds every save behind it, and the test then fails somewhere else. Give the test store a seam instead: here a `.building-<commit>` file the fs store reads.
- `gap-test.sh after` compares the tree with `before`. A commit made between the two, by the session and not by the dry run, fails it. Run before, the dry run and after with nothing else in between.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
| Dec 31, 2026 | On home and Photography an edit after a publish dropped that build's news: "the last build's news no longer describes the page" (`lib/edit/home-editing.tsx`). | The page's own line still clears, but the build is followed from the record: the ring stays and a note says when it is live and that the edit is still a draft. | Bernardo: "it didnt alert me that a publish action was in progress. I think this is bad UX". |
