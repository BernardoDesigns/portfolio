# Atelier findings: claude/prose-is-not-media

## Findings

- A test that reads what the owner publishes has to match the thing it guards against, not a word that thing happens to hold. "never embed media" looked for `data:` or `base64` anywhere in a study, so the sentence "into synthetic data: same themes" in a study he published turned main red for every open pull request, with nothing wrong on the site. Pattern for a check over published words: match the shape (a `data:` address with its type, a `;base64,` payload) and prove it with a line of plain prose that must pass.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| None | | | |
