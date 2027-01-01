# Findings: claude/seo

## Findings

- 2027-01-01, logic: a title template in a layout also ends the title of a 404 answered inside that layout (a page past the end of a list), though the 404's file sits outside it. Instead: give the 404 an absolute title, and open one such address in the browser test.
- 2027-01-01, logic: a permanent redirect kept pointing at a study that was later taken off the site, so an old link went for good to a 404. Instead: when a page leaves the site, look for the old addresses that lead to it.

## Reversals

Reversals: none
