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

Written for the setup of Dec 26, 2026: cloud threads, each building one whole feature from the stored field to the page. Review this section when that setup changes. (Before it: two Claude Code windows on one Mac, each kept to its own lane.)

**One open pull request per shared file.** A thread may build across both lanes. What it may not do is change a file another open pull request is changing.

- Before a build starts, name the files it will change: `node lib/checks/check-shared-files.ts <file or folder/> ...`. If an open pull request holds one, wait for it, build something else, or stop and say so.
- The `shared files` check runs the same on every pull request, against the ones opened before it. The earlier one holds the file. After it merges or closes, edit the later one's description and the check runs again.
- Ledgers every build adds a line to are free, and a pull request nobody has touched for three days holds nothing (both lists are in `lib/checks/check-shared-files.ts`).

**The lanes are labels now.** The `Lane:` line of a pull request says what it touched: `site`, `cms`, or `site and cms`, then the kind of work (quick fix, logic, sketch first).

- **site** is `components/`, styles, tokens, Storybook, `docs/direction.md`, `app/(site)` pages, editor chrome and `tests/site/`.
- **cms** is `lib/`, `app/api/`, `app/edit/` wiring, `content/`, `proxy.ts`, `next.config.ts`, tests and e2e, and the data loading in `app/(site)/work/page.tsx` and `app/(site)/work/[slug]/page.tsx`.

**A small merge waits for a long build.** Before asking Bernardo for a merge, and again right before merging, run `bash ~/.claude/atelier/guardrails/merge-order.sh <PR number>`. If it warns that a bigger pull request in its final checks would have to run them again, say so above the question and suggest that one goes first. It never blocks: he decides.

## Atelier in every thread

Every thread works from the latest Atelier release (Bernardo, Dec 30, 2026). A cloud container starts without it: nothing in `~/.claude` on his Mac comes along, and this repo's session hooks don't run in a project thread.

- In a cloud container, run `bash tools/atelier-latest.sh` first, and again before each new build. It puts the newest release at `~/.claude/atelier` and prints its version. Then read `~/.claude/atelier/global/CLAUDE.md`. While a build is open it keeps the release that build started on.
- A command or agent the session doesn't list yet is read by path, from `~/.claude/atelier/commands/` or `~/.claude/atelier/agents/`.
- If it fails, say so in the thread and go on with this repo's own copies of the checks. Never name an Atelier version you didn't load.
- On the Mac there is nothing to run: Atelier updates itself when a session starts.

## Models

Atelier picks the Builder's model for each build (`~/.claude/atelier/disciplines/models.md`). The custom CMS always gets the strongest one:

Builder model: fable for lib/, app/api/, app/edit/, proxy.ts | the owner's pick for the CMS, 2026-12-24

## Published content

What Bernardo publishes from the CMS is his: the studies and `site.json` in `content/`, and `public/media/`. **A build never changes it** (Bernardo, Dec 28, 2026). The `published content` check (Atelier's) refuses a pull request that changes, adds or deletes one of those files, and shows the words before and after. The list is `.github/published-content.json`. The `sample-*` studies and `content/fixtures/` belong to the tests and are left out.

- Before every push, with the work committed: `git fetch origin main`, then `python3 .github/atelier/published-content.py - origin/main`. If it names a file you didn't mean to change, put it back: `git checkout origin/main -- <file>`.
- When a build has to move content, such as a new field in every study, ask Bernardo with the files named, and quote the question and the answer on a `Published files:` line. The check says the form.

## Commits

Once this repo is private, Vercel builds a commit only if its author is on Bernardo's Vercel team, and he is the only member. In a cloud container, before the first commit: `git config user.name "Bernardo Garcia"`, then `git config user.email "BernardoDesigns@users.noreply.github.com"`. Claude is named in the `Co-Authored-By` line. Never put his private email in a commit.

Every push to a pull request costs about 9 minutes of GitHub's checks, and a private repo pays for them (`docs/actions-minutes.md`). Run the floor in the container first, and push when the work is ready, not after every commit.

## PR descriptions

Every pull request's description carries, whoever opens it and however small the change:

- a `Lane:` line;
- a `## Owed` section whose every line ends with `Owner: <who>` (or one line `- Nothing owed.`). A check owed to Bernardo also gets its line in `docs/eyeball-list.md` in the same pull request, worded so he can do it without reading the PR;
- a `## Floor` section saying what was run;
- a `Findings:` line and a `Reversals:` line. Each says `none`, or names one and writes it in a file of this pull request's own, `docs/atelier-findings/<branch, dashes for slashes>.md`, so two open ones never clash there (a `## Findings` list, and a `## Reversals` table like the ones already there). `docs/atelier-findings.md` holds the older lines and the Known failures: read it and the folder, and add neither a finding nor a reversal to it. A finding is something Atelier should learn from this build. A reversal is an earlier decision this build undoes.

The `pr body` check (`lib/checks/check-pr-body.ts`) fails the PR until it does. Editing the description re-runs the check. Check a draft before opening the PR: `PR_BODY="$(cat body.md)" node lib/checks/check-pr-body.ts`.

Any build that isn't a quick fix also says which steps ran: `Steps run:`, `Steps not run:`, `Gap test:`, `Last fix:`, `Critic read up to:` and `Assumptions:`. The `pr steps` check (Atelier's, in `.github/atelier/`) fails the PR until it does, and says what it accepts. Check a draft first: `bash .github/atelier/pr-steps.sh body.md`. A quick fix is asked for nothing.

`Critic read up to: <commit>` names the last commit a Critic read. Code committed after it is refused, a lint fix and a change taken back too, until a fresh Critic reads it or Bernardo's word is on that line. Docs and main merged in don't count. Try it with the work committed: `python3 -I -B .github/atelier/read-up-to.py body.md origin/main`.

A line goes on `docs/eyeball-list.md` only if it needs Bernardo's phone, his ears, real time, or his eyes or an account of his. Everything else, run it yourself before the PR opens. When he says he used something, tick its line in that thread's next PR.

## The floor in a cloud container

A cloud container runs the whole floor: unit tests, the gate browser tests and the frozen ones. "It can't run here" is not a line for a PR's Floor. If a check fails only in the container, fix the check or say what is missing, once, in a PR of its own.

- The container's Playwright browser is a different build from the pinned one and nothing can be downloaded. Borrow it: `PLAYWRIGHT_BROWSERS_PATH="$(bash tools/cloud-browsers.sh)" npm run e2e:gate`, and the same in front of `npx playwright test --config e2e/frozen/playwright.config.ts`. Say in the Floor that the run used the container's browser. CI stays the check that counts.
- Tests run as root there, and root ignores a read-only folder. A test that needs a write or delete refused makes the call itself fail.

## New and shaky browser tests

Atelier's test checks live in `.github/atelier/`. Don't edit them here. No version is written here on purpose: a number kept by hand went old and made matching files look behind (Dec 30, 2026). The files are the answer. `python3 ~/.claude/atelier/templates/ci/install.py . --stale` names each one that differs from the Atelier you have and prints nothing when they all match, and `tools/atelier-latest.sh` runs it for you. If it names any, `--tests-only` in place of `--stale` refreshes them, in a pull request of its own. Four workflow files differ on purpose, to spend fewer minutes: `shaky-tests.yml`, `test-times.yml`, `pr-steps.yml` and `published-content.yml`. After a refresh, put their changes back (`docs/actions-minutes.md`). A unit test fails until you do.

- A browser test a pull request adds or changes has to pass five times in a row before the merge. Try it first, with the work committed: `python3 -I -B .github/atelier/new-tests.py origin/main`.
- Three nights a week the whole browser suite runs up to three times on main. A test that fails now and then gets a line under `## Known failures` in `docs/atelier-findings.md`, in a pull request of its own. The second date on a line means it is fixed before the next feature.
