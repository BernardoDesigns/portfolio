import { describe, expect, it } from "vitest";
import { prBodyProblems, section } from "../check-pr-body";

const GOOD = `Lane: quick fix

Findings: none
Reversals: none

## What changed

Words.

## Owed

- Touch on a real phone: tap Delete. Owner: Bernardo, this lane.
- A leftover class in one selector. Owner: site lane, next site build.

## Floor

- Unit: vitest 1184 of 1185.
- Gate e2e: 50 of 50 locally.

Merge danger: two-way door.
`;

describe("prBodyProblems", () => {
  it("passes a description with a lane, owned owed lines and a floor", () => {
    expect(prBodyProblems(GOOD)).toEqual([]);
  });

  it("passes the same with Windows line ends, and with Floor before Owed", () => {
    expect(prBodyProblems(GOOD.replace(/\n/g, "\r\n"))).toEqual([]);
    expect(prBodyProblems("Lane: logic\nFindings: none\nReversals: none\n\n## Floor\n\n- build passed\n\n## Owed\n\n- Safari. Owner: Bernardo.\n")).toEqual([]);
  });

  it("fails an empty or missing description on every part, each line saying how to fix it", () => {
    for (const body of [undefined, null, "", "Fixes the thing.\n\n## What it does\n\nWords."]) {
      const found = prBodyProblems(body);
      expect(found).toHaveLength(5);
      expect(found[3]).toMatch(/^No "Findings:" line\. Add a line "Findings: none"/);
      expect(found[4]).toMatch(/^No "Reversals:" line\./);
      expect(found[0]).toMatch(/^No "Lane:" line\. Start the description/);
      expect(found[1]).toMatch(/^No "## Owed" section\./);
      expect(found[2]).toMatch(/^No "## Floor" section\./);
    }
  });

  it("fails a lane line that names no lane", () => {
    expect(prBodyProblems(GOOD.replace("Lane: quick fix", "Lane:"))).toEqual([expect.stringMatching(/names no lane/)]);
  });

  it("fails each owed line with no owner, and names the line", () => {
    const found = prBodyProblems(GOOD.replace(" Owner: Bernardo, this lane.", "").replace("Owner: site lane, next site build.", "Owner:"));
    expect(found).toHaveLength(2);
    expect(found[0]).toContain('"Touch on a real phone: tap Delete."');
    expect(found[1]).toContain("A leftover class");
  });

  it("reads a wrapped owed item as one line: the owner may sit on its last line", () => {
    const wrapped = GOOD.replace("- Touch on a real phone: tap Delete. Owner: Bernardo, this lane.", "- Touch on a real phone:\n  tap Delete. Owner: Bernardo, this lane.");
    expect(prBodyProblems(wrapped)).toEqual([]);
    expect(prBodyProblems(wrapped.replace(" Owner: Bernardo, this lane.", ""))).toEqual([expect.stringMatching(/names no owner: "Touch on a real phone: tap Delete\."/)]);
  });

  it("lets a PR say that nothing is owed, in so many words, but not leave the section empty", () => {
    const owedIs = (lines: string) => GOOD.replace(/## Owed[\s\S]*?## Floor/, `## Owed\n\n${lines}\n\n## Floor`);
    expect(prBodyProblems(owedIs("- Nothing owed."))).toEqual([]);
    expect(prBodyProblems(owedIs("None"))).toEqual([]);
    expect(prBodyProblems(owedIs(""))).toEqual([expect.stringMatching(/"## Owed" section is empty/)]);
  });

  it("fails an empty floor", () => {
    expect(prBodyProblems(GOOD.replace(/## Floor[\s\S]*?Merge danger/, "## Floor\n\n## Merge danger"))).toEqual([expect.stringMatching(/"## Floor" section is empty/)]);
  });

  it("does not count a template's commented-out headings", () => {
    expect(prBodyProblems("<!--\nLane: quick fix\n## Owed\n- x. Owner: me\n## Floor\n- y\nFindings: none\nReversals: none\n-->\nJust words.")).toHaveLength(5);
  });

  it("asks for a Findings and a Reversals line that say something", () => {
    expect(prBodyProblems(GOOD.replace("Findings: none\n", ""))).toEqual([expect.stringMatching(/^No "Findings:" line/)]);
    expect(prBodyProblems(GOOD.replace("Reversals: none", "Reversals:"))).toEqual([expect.stringMatching(/"Reversals:" line says nothing/)]);
    expect(prBodyProblems(GOOD.replace("Findings: none", "Finding: None."))).toEqual([]);
  });

  it("wants a named finding or reversal written into the PR's own findings file", () => {
    const named = GOOD.replace("Findings: none", "Findings: a sweep that waits for the network grows with every story").replace("Reversals: none", "Reversals: the cover is gone again");
    const eyeball = ["docs/eyeball-list.md"];
    expect(prBodyProblems(named, [...eyeball, "lib/x.ts"])).toEqual([expect.stringMatching(/"Findings:" line names one, and no file in docs\/atelier-findings\/ is added or changed/), expect.stringMatching(/"Reversals:" line names one/)]);
    expect(prBodyProblems(named, [...eyeball, "docs/atelier-findings/claude-a-build.md"])).toEqual([]);
    // The shared file is where two open PRs clashed, so a line there no longer counts.
    expect(prBodyProblems(named, [...eyeball, "docs/atelier-findings.md"])).toHaveLength(2);
    // Before the PR exists there are no files to look at: the lines are enough.
    expect(prBodyProblems(named)).toEqual([]);
  });

  it("wants a check owed to Bernardo on his list in the same PR, and no one else's", () => {
    expect(prBodyProblems(GOOD, ["lib/x.ts"])).toEqual([expect.stringMatching(/owed to Bernardo and isn't on his list: "Touch on a real phone: tap Delete\. Owner: Bernardo, this lane\."/)]);
    expect(prBodyProblems(GOOD, ["lib/x.ts", "docs/eyeball-list.md"])).toEqual([]);
    expect(prBodyProblems(GOOD.replace("Owner: Bernardo, this lane.", "Owner: the cms lane, after Bernardo's pick."), ["lib/x.ts"])).toEqual([]);
  });
});

describe("section", () => {
  it("ends at the next heading of its level, and keeps deeper headings inside", () => {
    expect(section("## Floor\n\n- a\n\n### More\n\n- b\n\n## Next\n\n- c", "Floor")).toEqual(["- a", "### More", "- b"]);
    expect(section("## Other\n", "Floor")).toBeUndefined();
  });
});
