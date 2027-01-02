// Writes lib/emoji/set.json, the list the editor's emoji picker shows, from the emojibase-data dev dependency.
// Run after that package is updated: node tools/make-emoji.mjs
// Kept: Unicode's emoji up to version 15.1, in its own order, in nine groups. Left out: the skin tone and hair parts
// (group 2), the lone regional letters (no group), and anything newer, which a device that lacks it draws as an empty box.
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const data = require("emojibase-data/en/data.json");

const NEWEST = 15.1;
const GROUPS = [
  [0, "Smileys and feelings"],
  [1, "People"],
  [3, "Animals and nature"],
  [4, "Food and drink"],
  [5, "Travel and places"],
  [6, "Activities"],
  [7, "Objects"],
  [8, "Symbols"],
  [9, "Flags"],
];

const kept = data.filter((one) => typeof one.group === "number" && one.version <= NEWEST).sort((a, b) => a.order - b.order);
const groups = GROUPS.map(([id, name]) => ({
  name,
  // Each emoji as [the character, its name, its tags in one string].
  emoji: kept.filter((one) => one.group === id).map((one) => [one.emoji, one.label, (one.tags ?? []).join(" ")]),
}));

const out = new URL("../lib/emoji/set.json", import.meta.url);
writeFileSync(out, `${JSON.stringify({ unicode: NEWEST, groups })}\n`);
console.log(`${groups.reduce((sum, group) => sum + group.emoji.length, 0)} emoji in ${groups.length} groups`);
