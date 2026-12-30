# Findings: claude/session-history-sketch

## Findings

- The kill-line parser refuses a plain "keep opt 4" (Dec 30, 2026): no hyphen, and no line for the other option. The owner's pick was not in doubt. The parser could take "opt 4" for "opt-4", and take one "keep" as the pick with the rest killed with no reason, as it already does for "I pick opt-4 because". As it stands the choice is to make him type it again or to leave the sketch check red.
- The parser also refused his round 1 reply, "I like opt-2 if it shows me a preview...": a pick with "if" reads as a pick with no reason. That reply was a new option, and the refusal said nothing of the kind.
- The store hands a draft back with its keys in the schema's order, and the editor holds them in the order they were typed. A check that asks "is this the page I kept?" by comparing the two as text said no every time, so the first run after a refresh started the steps over. Compare with the keys in one order (`pageKey` in lib/puck/history.tsx). Caught by the browser test, not by the unit tests, which built both sides the same way.
- A line centered with `left: 50%` and a shift can only be half the window wide, so it wrapped on a phone with room beside it. Center a fixed line between two insets with `width: fit-content` instead.
