import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { editPathFor, isEditKey } from "../edit-shortcut";

const key = (k: Partial<KeyboardEvent>) => ({ key: "E", code: "", shiftKey: true, altKey: false, metaKey: false, ctrlKey: false, ...k });

describe("editPathFor", () => {
  it.each([
    ["/work/casetext-ai-research", "/edit/work/casetext-ai-research"],
    ["/work/digital-dividend/", "/edit/work/digital-dividend"],
    ["/", "/edit"],
    ["/work", "/edit"],
    ["/work/a/b", "/edit"],
    ["/photography", "/edit/photography"],
    ["/photography/", "/edit/photography"],
    ["/photography/2", "/edit/photography"],
    ["/photography/14/", "/edit/photography"],
    ["/photography/more", "/edit"],
    ["/work/%2F%2Fevil", "/edit"],
  ])("%s goes to %s", (from, to) => {
    expect(editPathFor(from)).toBe(to);
  });

  it.each(["/edit", "/edit/work/casetext-ai-research", "/edit/photography", "/edit/sign-in"])("leaves %s to the editor", (from) => {
    expect(editPathFor(from)).toBeNull();
  });

  it("still opens edit mode from a page whose path only starts with edit", () => {
    expect(editPathFor("/editorial")).toBe("/edit");
  });
});

describe("isEditKey", () => {
  it("is Cmd+Shift+E on a Mac and Ctrl+Shift+E elsewhere", () => {
    expect(isEditKey(key({ metaKey: true }), true)).toBe(true);
    expect(isEditKey(key({ ctrlKey: true }), false)).toBe(true);
    // Caps lock or no Shift glyph: the letter's case doesn't matter.
    expect(isEditKey(key({ metaKey: true, key: "e" }), true)).toBe(true);
    // A layout where the E key types another letter: the physical key counts.
    expect(isEditKey(key({ ctrlKey: true, key: "У", code: "KeyE" }), false)).toBe(true);
  });

  it.each([
    ["Ctrl on a Mac", key({ ctrlKey: true }), true],
    ["Cmd off a Mac", key({ metaKey: true }), false],
    ["no Shift", key({ metaKey: true, shiftKey: false }), true],
    ["with Alt", key({ metaKey: true, altKey: true }), true],
    ["Cmd and Ctrl", key({ metaKey: true, ctrlKey: true }), true],
    ["another letter", key({ metaKey: true, key: "R" }), true],
  ])("ignores %s", (_, event, mac) => {
    expect(isEditKey(event, mac)).toBe(false);
  });
});

describe("the listener file", () => {
  it("imports React, the page's path, the draft sheet, the hold and the keyboard look and nothing else, so public pages ship no editor code", () => {
    const source = fs.readFileSync(path.join(__dirname, "../edit-shortcut.tsx"), "utf8");
    // Static, side-effect and dynamic imports, and require, in either quote.
    const imports = (code: string) => [...code.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)["']([^"']+)["']/g)].map(([, from]) => from);
    // next/navigation is the router every page has already: the hold is armed again when the path changes without a load.
    // keep-place (Dec 30, 2026: the editor opens where the page was) imports nothing itself.
    expect(imports(source)).toEqual(["react", "next/navigation", "@/components/sheet/draft-sheet", "./edit-hold", "./keep-place", "./keyboard-look"]);
    expect(imports(fs.readFileSync(path.join(__dirname, "../keep-place.ts"), "utf8"))).toEqual([]);
    const bare = (file: string) => fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    // The hold (Dec 30, 2026) brings one file with it, the Under Construction page's door.
    expect(imports(bare("../edit-hold.ts"))).toEqual(["@/components/oopsie/door"]);
    // The rest ride to every public page with it and import nothing at all.
    for (const neighbour of ["../keyboard-look.ts", "../../../components/sheet/draft-sheet.ts", "../../../components/oopsie/door.ts"]) {
      expect(bare(neighbour)).not.toMatch(/\bimport\b|\brequire\s*\(/);
    }
  });
});
