import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { DOOR } from "@/components/oopsie/door";
import { HELD_NOT_TAPPED, holdArmed, isStudyPath } from "../edit-hold";

const read = (file: string) => fs.readFileSync(file, "utf8");

describe("the hold into the editor on a case study page", () => {
  it.each([
    ["/work/atelier", true],
    ["/work/digital-dividend/", true],
    ["/", false],
    ["/work", false],
    ["/work/a/b", false],
    ["/photography", false],
    ["/edit/work/atelier", false],
    ["/under-construction", false],
  ])("%s is a case study page: %s", (path, yes) => {
    expect(isStudyPath(path)).toBe(yes);
  });

  it("is armed only on a case study page, in a browser that knows the editor, on a touch screen", () => {
    expect(holdArmed("/work/atelier", true, true)).toBe(true);
    // A visitor's phone: the page keeps its own long press, and nothing hints at the editor.
    expect(holdArmed("/work/atelier", false, true)).toBe(false);
    // A mouse has the key.
    expect(holdArmed("/work/atelier", true, false)).toBe(false);
    // Home has its dot, the Under Construction page its print.
    expect(holdArmed("/", true, true)).toBe(false);
  });

  it("is home's hold: the door's numbers and the door's ring, and the phone's own long press off only while armed", () => {
    const hold = read("lib/shortcut/edit-hold.ts");
    expect(hold).toContain("createDoor(root, ring, open)");
    expect(hold).toContain('ring.className = "build-hold edit-hold";');
    expect({ ms: DOOR.ms, wait: DOOR.wait, slop: DOOR.slop }).toEqual({ ms: 1500, wait: 250, slop: 10 });
    for (const name of ["-webkit-touch-callout", "-webkit-user-select", "user-select"]) expect(hold).toContain(`["${name}", "none"]`);
    // Put back as they were when it is disarmed.
    expect(hold).toMatch(/for \(const \[name, value\] of before\) \{\s*if \(value\) root\.style\.setProperty\(name, value\);\s*else root\.style\.removeProperty\(name\);/);
    // A press that filled a third of the ring is not a tap on what is under the finger.
    expect(HELD_NOT_TAPPED).toBeCloseTo(1 / 3);
    const css = read("app/globals.css");
    expect(css).toMatch(/\.edit-hold \{\s*z-index: 900;\s*\}/);
    expect(css).toMatch(/\.draft-sheet \{[^}]*z-index: 1000;/);
  });

  it("goes where the key goes, and the shortcut ships no editor code for it", () => {
    const shortcut = read("lib/shortcut/edit-shortcut.tsx");
    expect(shortcut).toContain("holdArmed(pathname, knownEditor(), window.matchMedia(\"(hover: none), (pointer: coarse)\").matches)");
    expect(shortcut).toContain("const to = editPathFor(location.pathname);");
    expect(read("lib/shortcut/edit-hold.ts").match(/^import .*$/gm)).toEqual(['import { createDoor } from "@/components/oopsie/door";']);
    expect(read("components/oopsie/door.ts")).not.toMatch(/^import /m);
  });
});
