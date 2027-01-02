// The emoji picker's list and its search. The list itself is handed in (lib/emoji/set.json, made by tools/make-emoji.mjs).

// One emoji: the character, its name, its tags in one string.
export type Emoji = [char: string, name: string, tags: string];
export type EmojiGroup = { name: string; emoji: Emoji[] };

// How many the Lately row holds, and how many cells a row has.
export const LATELY = 8;
export const ROW = 8;

const words = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * The emoji a search finds, in one list: every typed word must begin a word of the name or of a tag. Those found by
 * name come before those found by a tag alone, each in the list's own order. An empty search finds nothing.
 */
export function findEmoji(groups: EmojiGroup[], typed: string): Emoji[] {
  const asked = words(typed);
  if (!asked.length) return [];
  const byName: Emoji[] = [];
  const byTag: Emoji[] = [];
  for (const group of groups) {
    for (const one of group.emoji) {
      const name = words(one[1]);
      const starts = (list: string[], word: string) => list.some((has) => has.startsWith(word));
      if (asked.every((word) => starts(name, word))) byName.push(one);
      else {
        const all = [...name, ...words(one[2])];
        if (asked.every((word) => starts(all, word))) byTag.push(one);
      }
    }
  }
  return [...byName, ...byTag];
}

/** Lately with one more placed: the newest first, no doubles, `LATELY` at most. */
export const withLatest = (lately: string[], char: string) => [char, ...lately.filter((one) => one !== char)].slice(0, LATELY);

/** Lately's characters as list entries, in Lately's order. One the list doesn't know is left out. */
export function known(groups: EmojiGroup[], chars: string[]): Emoji[] {
  const all = new Map(groups.flatMap((group) => group.emoji.map((one) => [one[0], one] as const)));
  return chars.flatMap((char) => {
    const one = all.get(char);
    return one ? [one] : [];
  });
}
