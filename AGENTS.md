<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Lanes

Two Claude Code windows work this repo. Each stays in its own lane.

- **site** owns `components/`, styles, tokens, Storybook, `docs/direction.md`, `app/(site)` pages and editor chrome.
- **cms** owns `lib/`, `app/api/`, `app/edit/` wiring, `content/`, `proxy.ts`, tests and e2e.

Exceptions from C2:

- **site** also owns `tests/site/`, which checks only site-lane files (tokens, styles, Storybook). Everything else under `tests/` and `e2e/` stays cms.
- **cms** also owns `app/(site)/work/page.tsx`, `app/(site)/work/[slug]/page.tsx` (data loading, generateStaticParams, notFound) and `lib/puck/`.
- **cms** owns `next.config.ts` (from C7). **site** asks for changes.
- **cms** creates `components/blocks/` in C2 as bare semantic HTML with no styling. From S5 on, **site** owns and styles it.

Neither window edits the other's lane. If work needs the other lane, stop and say so.

## Models

Atelier picks the Builder's model for each build (`~/.claude/atelier/disciplines/models.md`). The custom CMS always gets the strongest one:

Builder model: fable for lib/, app/api/, app/edit/, proxy.ts | the owner's pick for the CMS, 2026-12-24

## PR descriptions

Every pull request's description carries a `Lane:` line, a `## Owed` section whose every line ends with `Owner: <who>` (or one line `- Nothing owed.`), and a `## Floor` section saying what was run. The `pr body` check (`lib/checks/check-pr-body.ts`) fails the PR until it does, whoever opens it and however small the change. Editing the description re-runs the check.

## The floor in a cloud container

A cloud container runs the whole floor: unit tests, the gate browser tests and the frozen ones. "It can't run here" is not a line for a PR's Floor. If a check fails only in the container, fix the check or say what is missing, once, in a PR of its own.

- The container's Playwright browser is a different build from the pinned one and nothing can be downloaded. Borrow it: `PLAYWRIGHT_BROWSERS_PATH="$(bash tools/cloud-browsers.sh)" npm run e2e:gate`, and the same in front of `npx playwright test --config e2e/frozen/playwright.config.ts`. Say in the Floor that the run used the container's browser. CI stays the check that counts.
- Tests run as root there, and root ignores a read-only folder. A test that needs a write or delete refused makes the call itself fail.
