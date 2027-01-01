# GitHub's minutes, and going private

Written Dec 31, 2026, when Bernardo asked for the repo to be ready to go private. Public repos run GitHub's checks for free. A private one gets $12 a month on GitHub Free, or $18 on Pro ([GitHub's prices](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). A normal machine is $0.006 a minute, the small one (`ubuntu-slim`) $0.002. Each job counts as at least a whole minute.

## What the checks used, Dec 23 to 30

Measured from GitHub's own run times: all runs counted, up to 45 runs of each workflow timed, then scaled up. 143 pull requests were opened from Dec 22 to 30, about 16 a day.

| Workflow | Runs | Minutes a run | Minutes in 8 days |
| --- | --- | --- | --- |
| Checks, on pull requests | 208 | 2.4 | 490 |
| Checks, on main | 255 | 2.4 | 612 |
| Gate e2e, on pull requests | 208 | 6.1 | 1276 |
| Gate e2e, on main | 255 | 5.7 | 1462 |
| New browser tests | 129 | 2.6 | 335 |
| PR body, PR steps, Published content | 651 | 1 to 1.5 | 845 |
| Time limits | 985 | 1 | 985 |
| Shaky tests | 7 | 57 | 399 |
| **All** | | | **6405** |

That pace is about 24,000 minutes a month, $144. Shaky tests, the one that looks big, is 6% of it.

## What changed

- A publish from the CMS runs no checks. The CMS checks the content before it commits, and Vercel's build puts it live. About half the runs on main were publishes.
- Gate e2e runs on pull requests only. There it already runs on the pull request merged into main, as main was at that moment. If two pull requests merge close together and break each other, the next pull request or the next hunt shows it, up to three days later.
- The small checks (PR body, shared files, PR steps, Published content, Time limits) run on the small machine.
- Time limits watches the two long browser checks, not four workflows.
- Shaky tests runs Monday, Wednesday and Friday, three runs of the suite at most, not twenty every night. It finds a rare shaky test more slowly, and there are no failed Gate e2e runs on main for it to learn from. Since Atelier 2.22.0 it reads the failed ones on pull requests instead, which takes two or three minutes a hunt, ten at most. It still says when main is broken.

At the same pace that is an estimated $65 to $70 a month, or about 14 cents a pull request. So $12 covers about 3 pull requests a day. What is left is almost all the real tests on pull requests, and those stay.

Four of these files come from Atelier's kit. A refresh undoes the changes, and `lib/checks/__tests__/actions-minutes.test.ts` fails when it does.

## What else changes when the repo is private

- **Vercel** deploys a commit on a private repo only if its author is on the Vercel team, by [its docs](https://vercel.com/docs/git). The CMS publishes under Bernardo's name for that reason (`lib/stores/github.ts`), and GitHub puts his name on every merge he makes. A pull request's preview needs his name on its last commit too: see AGENTS.md, Commits. Before Dec 12, 2026 this repo was private and commits by the CMS's bot and by Claude did deploy, so the rule may be looser than it reads. Only a publish after the switch settles it.
- **Rulesets** need GitHub Pro on a private repo. On Free, "main checks" stops guarding main, and only the habit of merging on green is left.
- **The budget.** With a $0 Actions budget, or no card on file, checks stop when the allowance is used up. December's was 90% used by Dec 12, and it starts over on Jan 1.
- **The window on home** draws Bernardo's GitHub contributions. Work in a private repo counts there if his profile shows private contributions (GitHub, Settings, Public profile).
