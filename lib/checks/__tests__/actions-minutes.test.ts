import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * A private repo pays for GitHub's minutes (docs/actions-minutes.md). Some of these workflows come from Atelier's kit,
 * and a refresh writes them back as the kit has them. This is what goes red then, so the savings are put back by hand.
 */
const workflow = (name: string) => fs.readFileSync(path.join(process.cwd(), ".github/workflows", name), "utf8");
const machines = (name: string) => [...workflow(name).matchAll(/^ +runs-on: (\S+)/gm)].map((hit) => hit[1]);

describe("GitHub's minutes in a private repo", () => {
  it.each(["pr-body.yml", "pr-steps.yml", "published-content.yml", "test-times.yml"])("%s runs on the small machine", (name) => {
    expect(new Set(machines(name))).toEqual(new Set(["ubuntu-slim"]));
  });

  it("a publish from the CMS runs no checks", () => {
    expect(workflow("checks.yml")).toMatch(/push:\n {4}branches: \[main\]\n {4}paths-ignore:\n {6}- "content\/\*\*"\n {6}- "public\/media\/\*\*"\n/);
    expect(workflow("gate-e2e.yml")).not.toMatch(/^ {2}push:/m);
  });

  it("the hunt for shaky tests runs three nights a week, three runs at most", () => {
    const hunt = workflow("shaky-tests.yml");
    expect(hunt).toContain('- cron: "41 8 * * 1,3,5"');
    // The whole step: a slip in it once made the file one GitHub can't read, and no hunt would have started.
    expect(hunt).toMatch(/^ {8}env:\n {10}NIGHT_RUNS: "3"\n {10}NIGHT_MINUTES: "25"\n {8}run: python3 \S.* night$/m);
  });

  it("the time limit warning watches only the two long checks", () => {
    expect(workflow("test-times.yml")).toContain('workflows: ["Gate e2e", "New browser tests"]');
  });
});
