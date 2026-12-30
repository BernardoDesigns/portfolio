# Atelier findings: claude/phone-heading-sizes

## Findings

- Two type sizes met at a clamp's floor and nobody saw it. A section title's `clamp(36px, 5vw, 64px)` and an H3's fixed 36px are different on a desktop, where the work was looked at, and the same under 720px. When a size is a clamp, compare its floor and its ceiling with every fixed size that sits beside it on the page.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | Anton was never under 36px but for a metric's unit. On a phone an H2 typed in text is 31px and an H3 26px now | production, by the owner, on his phone | a sketch round and one small PR |
