import { describe, expect, it } from "vitest";
import { prBodyProblems, section } from "../check-pr-body";

const GOOD = `Lane: quick fix

Finding: something was off. Instead: do the other thing.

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
    expect(prBodyProblems("Lane: logic\n\n## Floor\n\n- build passed\n\n## Owed\n\n- Safari. Owner: Bernardo.\n")).toEqual([]);
  });

  it("fails an empty or missing description on all three, each line saying how to fix it", () => {
    for (const body of [undefined, null, "", "Fixes the thing.\n\n## What it does\n\nWords."]) {
      const found = prBodyProblems(body);
      expect(found).toHaveLength(3);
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
    expect(prBodyProblems("<!--\nLane: quick fix\n## Owed\n- x. Owner: me\n## Floor\n- y\n-->\nJust words.")).toHaveLength(3);
  });
});

describe("section", () => {
  it("ends at the next heading of its level, and keeps deeper headings inside", () => {
    expect(section("## Floor\n\n- a\n\n### More\n\n- b\n\n## Next\n\n- c", "Floor")).toEqual(["- a", "### More", "- b"]);
    expect(section("## Other\n", "Floor")).toBeUndefined();
  });
});
