// Finds literal color values used for styling: hex, color functions, CSS named
// colors, and Tailwind color utilities (bg-white, text-red-500, bg-[red]).
// transparent, currentColor, inherit, var(), and color-mix() of tokens pass.
const NAMED = (
  "white black red blue green yellow orange purple pink brown gray grey cyan magenta lime teal navy maroon olive silver " +
  "aqua fuchsia gold indigo violet tan salmon coral crimson khaki ivory beige azure lavender plum orchid turquoise " +
  "tomato linen snow sienna peru wheat bisque chocolate firebrick goldenrod orangered hotpink skyblue slategray"
).split(" ");
const PALETTE = "slate gray zinc neutral stone red orange amber yellow lime green emerald teal cyan sky blue indigo violet purple fuchsia pink rose";
const named = NAMED.join("|");
const PREFIX = "(?:bg|text|border|outline|ring|fill|stroke|shadow|accent|caret|decoration|divide|from|via|to|placeholder)";

const patterns = [
  /(?<![%&\w])#[0-9a-f]{3,8}\b/i,
  /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i,
  new RegExp(`\\b${PREFIX}(?:-[a-z]+)?-(?:${named}|(?:${PALETTE.split(" ").join("|")})-\\d{2,3})(?![\\w-])`, "i"),
  new RegExp(`\\b${PREFIX}(?:-[a-z]+)?-\\[(?:${named})\\]`, "i"),
  new RegExp(`(?:color|background(?:-color)?|fill|stroke|--[\\w-]+)\\s*[:=]\\s*["'\`]?(?:${named})(?![\\w-])`, "i"),
];
const cssValue = new RegExp(`:[^;{}]*(?<![\\w-])(?:${named})(?![\\w-])`, "i");

export function findLiteralColors(source: string, isCss: boolean, skip?: RegExp): string[] {
  // Visible label text between tags (a swatch caption) is not styling.
  const text = isCss ? source : source.replace(/>([^<>{}]*)</g, "><");
  const hits: string[] = [];
  text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .forEach((line, i) => {
      if (skip?.test(line)) return;
      const code = line
        .replace(/\/\/.*$/, "")
        .replace(/color-mix\([^)]*\)/g, "")
        .replace(/var\([^)]*\)/g, "")
        .replace(/url\([^)]*\)/g, "");
      if (patterns.some((p) => p.test(code)) || (isCss && cssValue.test(code))) hits.push(`${i + 1}: ${line.trim()}`);
    });
  return hits;
}
