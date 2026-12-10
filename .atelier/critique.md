# Critique: feat/link-safety (C2 slice 2)

I ran one Critic pass, code only. There are no screens, so G1, G5, G6, G10 and G11 are SPEC exceptions. The Critic was read-only and reviewed the SPEC, `lib/content/schema.ts`, `lib/content/__tests__/urls.test.ts` and the assumptions log.

Core tension: it holds. One shared rule (`safeUrl`) uses the platform URL parser. `javascript:`, `data:`, odd spellings and bare strings all fail, and draft and publish use the same check.

Before the pass ended, I found and fixed one issue myself. `/\t/evil.example` got past the prefix-based site-path check, because a browser strips the tab and reads it as `//evil.example`. Site paths now have to resolve to the site's own origin. Tests cover `/\t/` and `/\n/`. The Critic judged the fixed state.

## Findings and what happened

Must-fix: none.

1. minor. A Vimeo link with a safe scheme but the wrong host gave two messages. Fixed: the cross-check now runs only when `vimeoUrl` passes its own check. The test asserts a single line.
2. minor. The media `src` rows in the test table would also pass on main, since C1 already required https or a site path. Kept: they pin the behaviour. The rich text href rows are the real regression guard.
3. minor. `isSafeUrl(src) && protocolOf(src) === "https:"` is redundant. Kept on purpose, so every URL field visibly goes through the shared rule.
4. minor. An empty `href: ""` on a mark fails. Recorded in B3.

The fixes were made after the pass and were not re-reviewed, since the budget was one pass. Typecheck, lint, 80 tests and build pass after them.

Verdict: pass
