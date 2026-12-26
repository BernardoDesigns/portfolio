import { describe, expect, it } from "vitest";
import { heldFiles, report, STALE_DAYS, type OpenPr } from "../check-shared-files";

const NOW = new Date("2026-12-26T12:00:00Z");
const pr = (number: number, files: string[], updatedAt = "2026-12-26T10:00:00Z"): OpenPr => ({ number, title: `PR ${number}`, updatedAt, files });

describe("heldFiles", () => {
  it("is clear when no open pull request changes the same file", () => {
    expect(heldFiles(["lib/stores/blob.ts"], [pr(7, ["lib/stores/fs.ts", "components/Bar.tsx"])], NOW)).toEqual([]);
    expect(heldFiles(["lib/stores/blob.ts"], [], NOW)).toEqual([]);
  });

  it("names each shared file with the pull request that holds it, across lanes", () => {
    const others = [pr(7, ["lib/stores/blob.ts", "components/Bar.tsx"]), pr(9, ["components/Bar.tsx"])];
    expect(heldFiles(["components/Bar.tsx", "lib/stores/blob.ts", "README.md"], others, NOW)).toEqual([
      { file: "components/Bar.tsx", number: 7, title: "PR 7" },
      { file: "components/Bar.tsx", number: 9, title: "PR 9" },
      { file: "lib/stores/blob.ts", number: 7, title: "PR 7" },
    ]);
  });

  it("takes a folder, with its slash, for everything under it, and never a name that only starts the same", () => {
    const others = [pr(7, ["lib/stores/blob.ts", "lib/stores-old/x.ts"])];
    expect(heldFiles(["lib/stores/"], others, NOW).map((h) => h.file)).toEqual(["lib/stores/blob.ts"]);
    expect(heldFiles(["lib/stores"], others, NOW)).toEqual([]);
  });

  it("lets two pull requests add to a ledger", () => {
    expect(heldFiles(["docs/eyeball-list.md", "package-lock.json"], [pr(7, ["docs/eyeball-list.md", "package-lock.json"])], NOW)).toEqual([]);
  });

  it("stops counting a pull request nobody has touched for three days", () => {
    const old = new Date(NOW.getTime() - STALE_DAYS * 86_400_000).toISOString();
    const almost = new Date(NOW.getTime() - STALE_DAYS * 86_400_000 + 1000).toISOString();
    expect(heldFiles(["a.ts"], [pr(7, ["a.ts"], old)], NOW)).toEqual([]);
    expect(heldFiles(["a.ts"], [pr(7, ["a.ts"], almost)], NOW)).toHaveLength(1);
  });
});

describe("report", () => {
  it("says the way is clear, or names the file, the pull request and what to do", () => {
    expect(report([])).toBe("No open pull request changes these files.");
    const said = report([{ file: "a.ts", number: 7, title: "The other build" }]);
    expect(said).toContain("- a.ts is being changed by #7 (The other build)");
    expect(said).toContain("Wait for the earlier one to merge or close");
  });
});
