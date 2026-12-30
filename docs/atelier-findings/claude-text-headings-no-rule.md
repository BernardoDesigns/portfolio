# Atelier findings: claude/text-headings-no-rule

## Findings

- None.

## Reversals

| When | What flipped | Caught at | Cost |
| --- | --- | --- | --- |
| 2026-12-30 | An H2 or H3 typed inside text carried the slab above it, like a Section heading block (blocks-1 spec, item 10). They carry none now; the block keeps its slab | production, by the owner | one small PR |
