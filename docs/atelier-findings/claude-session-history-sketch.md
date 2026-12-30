# Findings: claude/session-history-sketch

## Findings

- The kill-line parser refuses a plain "keep opt 4" (Dec 30, 2026): no hyphen, and no line for the other option. The owner's pick was not in doubt. The parser could take "opt 4" for "opt-4", and take one "keep" as the pick with the rest killed with no reason, as it already does for "I pick opt-4 because". As it stands the choice is to make him type it again or to leave the sketch check red.
- The parser also refused his round 1 reply, "I like opt-2 if it shows me a preview...": a pick with "if" reads as a pick with no reason. That reply was a new option, and the refusal said nothing of the kind.
