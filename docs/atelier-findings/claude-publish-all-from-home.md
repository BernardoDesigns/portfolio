# Findings: claude/publish-all-from-home

## Findings

- A blanket action on a shared test store reaches into every other test. Home's Publish all would have published the drafts other browser tests were in the middle of. The gap test caught it before any code. Worth a line for the Builder: when a new action acts on "everything", ask what "everything" is while the tests run side by side, and give it a narrow seam there (`E2E_PUBLISH_ALL_ONLY`) plus a project of its own.
- The kit greys Publish beside the status `Live`, whatever `canPublish` says. A page that gains a second reason to publish has to say so in its status too, or the button can't light.
- A row that reads "Published" draws no status words at all. A test that waits for the word waits for ever: assert that the words are gone.

## Reversals

| Date | Earlier decision | What this build does instead | Why |
| --- | --- | --- | --- |
| Jan 1, 2027 | Dec 28, 2026: "one Publish for everything" was passed over; other studies' drafts stay drafts until published from their own pages. | Home's Publish sends every study with unpublished changes. A study's own Publish is unchanged. | Bernardo: "I should be able to publish all the changes from there as well instead of from individual pages". |
| Jan 1, 2027 | Home's status spoke of home's own draft only. | It reads Unpublished changes while a case study waits. | Publish all is lit only beside a status with something to publish. |
