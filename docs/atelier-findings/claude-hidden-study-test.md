# Atelier findings: claude/hidden-study-test

## Findings

- A unit test named one of the owner's real studies as "a hidden study". He showed it with a publish, which no check runs on, and main's checks went red for every pull request after. The browser tests were moved off real content on purpose; unit tests were not. A test that needs a study in some state should find one in that state or carry its own, never name one of his.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
