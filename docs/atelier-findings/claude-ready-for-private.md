# Atelier findings: claude/ready-for-private

## Findings

- The CI kit has no setting for a private repo. A host that has to spend fewer minutes edits the kit's workflows by hand (the machine, how often the night hunt runs, `NIGHT_RUNS`, which workflows Time limits watches), and the next refresh writes the kit's own back. A few of those in a host file the installer reads, such as `.github/new-tests.json`, would survive a refresh.
- The kit's small checks each start a job of their own on a normal machine for about 20 seconds of work, and GitHub counts a whole minute. Time limits alone was 985 runs in 8 days here, more than the nightly hunt. `ubuntu-slim` costs a third.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-31 | Gate e2e ran on main after every merge and every publish; now on pull requests only. The night hunt ran every night, twenty runs; now three nights a week, three runs | the owner asked to go private | this PR |
