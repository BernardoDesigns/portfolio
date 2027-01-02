import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { findEmoji, known, LATELY, withLatest, type EmojiGroup } from "@/components/editor/emoji";
import set from "@/lib/emoji/set.json";

// The emoji picker's list and search (docs/specs/emoji-picker.md).
const groups = set.groups as EmojiGroup[];
const all = groups.flatMap((group) => group.emoji);
const chars = (list: { 0: string }[]) => list.map((one) => one[0]);

afterEach(() => vi.unstubAllGlobals());

describe("the emoji list", () => {
  it("has nine named groups, each with emoji, and no emoji twice", () => {
    expect(groups.map((group) => group.name)).toEqual([
      "Smileys and feelings", "People", "Animals and nature", "Food and drink", "Travel and places", "Activities", "Objects", "Symbols", "Flags",
    ]);
    for (const group of groups) expect(group.emoji.length).toBeGreaterThan(0);
    expect(new Set(chars(all)).size).toBe(all.length);
  });

  it("gives every emoji a character and a name, and lists none of the skin tone or hair parts", () => {
    for (const [char, name, tags] of all) {
      expect(char.length).toBeGreaterThan(0);
      expect(name.trim()).toBe(name);
      expect(name.length).toBeGreaterThan(0);
      expect(typeof tags).toBe("string");
    }
    // The five tones, and a tone inside any emoji: a hand is the yellow one.
    expect(all.filter(([char]) => /[\u{1F3FB}-\u{1F3FF}]/u.test(char))).toEqual([]);
    // Red hair, curly hair, white hair, bald, as parts on their own.
    expect(all.filter(([char]) => /^[\u{1F9B0}-\u{1F9B3}]$/u.test(char))).toEqual([]);
    // The lone regional letters.
    expect(all.filter(([char]) => /^[\u{1F1E6}-\u{1F1FF}]$/u.test(char))).toEqual([]);
  });

  it("stops at Unicode 15.1, so nothing in it is drawn as an empty box on a current device", () => {
    expect(set.unicode).toBe(15.1);
    // Added in 16: the face with bags under its eyes. In 15.1: the lime. In 15: the shaking face.
    expect(chars(all)).not.toContain("\u{1FAE9}");
    expect(chars(all)).toContain("\u{1F34B}\u200D\u{1F7E9}");
    expect(chars(all)).toContain("\u{1FAE8}");
  });

  it("is loaded by the editor's layer alone, on demand: no other file names the list, the layer or the picker", () => {
    // One dynamic import, in the editor's own layer.
    expect(readFileSync("lib/puck/emoji-layer.tsx", "utf8")).toContain('import("../emoji/set.json")');
    const files = ["app", "components", "lib", "proxy.ts"].flatMap((root) =>
      root.endsWith(".ts") ? [root] : (readdirSync(root, { recursive: true }) as string[]).map((file) => join(root, file)).filter((file) => /\.(ts|tsx)$/.test(file) && !file.includes("__tests__")),
    );
    const naming = (pattern: RegExp) => files.filter((file) => pattern.test(readFileSync(file, "utf8"))).sort();
    expect(naming(/(import|from)[^\n]*emoji\/set\.json/)).toEqual(["lib/puck/emoji-layer.tsx"]);
    expect(naming(/from "[^"]*\/emoji-layer"/)).toEqual(["lib/puck/chrome.tsx"]);
    expect(naming(/editor\/EmojiPicker["']|from "\.\/EmojiPicker"/)).toEqual(["lib/puck/emoji-layer.tsx"]);
  });

  it("reads Lately from storage as strings only, none twice, eight at most", async () => {
    const { LATELY_KEY, readLately } = await import("@/lib/puck/emoji-layer");
    const stored = (value: string | null) => vi.stubGlobal("window", { localStorage: { getItem: (key: string) => (key === LATELY_KEY ? value : null) } });
    stored(JSON.stringify(["🚀", "🚀", 4, null, "✅", "1", "2", "3", "4", "5", "6", "7", "8"]));
    expect(readLately()).toEqual(["🚀", "✅", "1", "2", "3", "4", "5", "6"]);
    for (const bad of [null, "not json", "{}", '"🚀"']) {
      stored(bad);
      expect(readLately()).toEqual([]);
    }
    vi.stubGlobal("window", { get localStorage(): Storage { throw new Error("refused"); } });
    expect(readLately()).toEqual([]);
  });
});

describe("emoji search", () => {
  it("finds by the start of a word in the name, names before tags, in the list's order", () => {
    const found = findEmoji(groups, "rock");
    // The rock is in Animals and nature, before the rocket in Travel and places.
    expect(found.slice(0, 2).map((one) => one[1])).toEqual(["rock", "rocket"]);
    expect(chars(findEmoji(groups, "rocket"))[0]).toBe("🚀");
    // By tag alone: "launch" is a tag of the rocket, not in its name.
    expect(chars(findEmoji(groups, "launch"))).toContain("🚀");
    const check = findEmoji(groups, "check");
    expect(chars(check)).toContain("✅");
    const firstByTag = check.findIndex(([, name]) => !name.split(/[^a-z0-9]+/i).some((word) => word.toLowerCase().startsWith("check")));
    const lastByName = check.findLastIndex(([, name]) => name.split(/[^a-z0-9]+/i).some((word) => word.toLowerCase().startsWith("check")));
    if (firstByTag !== -1) expect(lastByName).toBeLessThan(firstByTag);
  });

  it("wants every typed word, in any order and any case, and never the middle of a word", () => {
    expect(chars(findEmoji(groups, "Mark CHECK"))).toContain("✅");
    expect(findEmoji(groups, "check zzz")).toEqual([]);
    // "ocket" is inside rocket and starts nothing.
    expect(chars(findEmoji(groups, "ocket"))).not.toContain("🚀");
  });

  it("finds nothing for an empty search, spaces or marks alone", () => {
    for (const typed of ["", "   ", ":", "-"]) expect(findEmoji(groups, typed)).toEqual([]);
  });

  it("never lists an emoji twice", () => {
    for (const typed of ["face", "hand", "s", "flag"]) {
      const found = chars(findEmoji(groups, typed));
      expect(new Set(found).size).toBe(found.length);
    }
  });
});

describe("lately", () => {
  it("puts the newest first, with no doubles, and keeps eight", () => {
    expect(LATELY).toBe(8);
    expect(withLatest([], "🚀")).toEqual(["🚀"]);
    expect(withLatest(["✅", "🚀"], "🚀")).toEqual(["🚀", "✅"]);
    const nine = withLatest(["1", "2", "3", "4", "5", "6", "7", "8"], "9");
    expect(nine).toEqual(["9", "1", "2", "3", "4", "5", "6", "7"]);
  });

  it("draws only what the list knows, in Lately's order", () => {
    expect(chars(known(groups, ["🚀", "not an emoji", "✅"]))).toEqual(["🚀", "✅"]);
    expect(known(groups, [])).toEqual([]);
  });
});
