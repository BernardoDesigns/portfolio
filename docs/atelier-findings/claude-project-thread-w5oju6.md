# Atelier findings: claude/project-thread-w5oju6

## Findings

- 2026-12-28, quick fix: every build added its finding at the same spot of one shared file, so PRs 317, 318 and 320 clashed there and nowhere else. 317 caught up with main twice in an hour and ran every check again each time. Instead: anything every pull request writes to is a file per pull request, not a line in one list.
