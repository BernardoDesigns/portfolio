# Atelier findings: claude/phone-hold-to-edit

## Findings

- "Anywhere on the page" met what the device already does there. A long press on text or an image belongs to the phone (select, save, preview), and a page can only have the gesture by taking those away. The ask named a gesture and an animation, so it looked like no question was left; the reality check (possible, meaningful, reachable) found the one that mattered, and it went to the owner as a card before the build closed. Run that check on every gesture an ask names, even when the ask is specific.
- In this Next.js, the path hook in a component the root layout mounts stops every page from being built ahead of time ("URL data in a Client Component outside of Suspense"). The build fails; type check, lint and unit tests do not see it. A component every page ships reads the path only inside its own child under Suspense.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | The edit shortcut every public page ships imported React, the draft sheet and the keyboard look, and nothing else. It also brings the hold and the Under Construction page's door now, and reads the page's path | this build, by its own unit test | none, the test was updated with the reason |
